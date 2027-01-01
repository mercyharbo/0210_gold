"""Run selected pytest files against a fresh loopback-only PostgreSQL cluster."""
import os
from pathlib import Path
import secrets
import socket
from shutil import copytree
import subprocess
import sys
from tempfile import TemporaryDirectory


def main():
    binary = Path(os.environ["PG_TEST_BIN"]).resolve()
    Path(".pytest_cache").mkdir(exist_ok=True)
    with TemporaryDirectory(prefix="commerce-", dir=".pytest_cache") as work:
        root = Path(work).resolve()
        data = root / "data"
        password = secrets.token_hex(32)
        password_file = root / "password"
        password_file.write_text(password + "\n", encoding="ascii")
        subprocess.run([binary / "initdb", "-D", data, "-U", "commerce_test", "--encoding=UTF8",
                        "--locale=C", "--auth=scram-sha-256", f"--pwfile={password_file}"], check=True)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = str(sock.getsockname()[1])
        ctl = [binary / "pg_ctl", "-D", data, "-w"]
        subprocess.run([*ctl, "-l", root / "postgres.log", "-o", f"-h 127.0.0.1 -p {port}", "start"], check=True)
        try:
            local_url = f"postgresql://commerce_test:{password}@127.0.0.1:{port}/postgres"
            env = dict(os.environ, APP_ENV="test", DATABASE_URL=local_url, DATABASE_URL_UNPOOLED=local_url,
                       RUN_COMMERCE_DB_TESTS="local", COMMERCE_TEST_PORT=port, COMMERCE_TEST_PASSWORD=password,
                       RUN_BACHS_SANDBOX_TESTS="0", RUN_NEON_CATALOG_TESTS="0")
            if sys.argv[1:] == ["--restore-drill"]:
                revision = prepare_snapshot(env)
            else:
                files = sys.argv[1:] or ["tests/test_commerce_orders.py", "tests/test_commerce_payments.py",
                                         "tests/test_commerce_reliability.py"]
                return subprocess.call([sys.executable, "-m", "pytest", "-o", "addopts=", "-q",
                                        "--tb=short", *files], env=env)
        finally:
            subprocess.run([*ctl, "-m", "fast", "stop"], check=True)
        return restore_drill(binary, root, data, port, env["DATABASE_URL"], revision)


def prepare_snapshot(env):
    import psycopg

    for args in (["upgrade", "head"], ["check"]):
        subprocess.run([sys.executable, "-m", "alembic", *args], env=env, check=True)

    url = env["DATABASE_URL"]
    with psycopg.connect(url, autocommit=True) as db:
        db.execute(Path("docs/launch-monitor.sql").read_text(encoding="utf-8"))
        revision = db.execute("SELECT version_num FROM alembic_version").fetchone()
        db.execute("CREATE TABLE restore_probe (orders int, payments int, stock int)")
        db.execute("INSERT INTO restore_probe VALUES (2, 1, 7)")
    return revision


def restore_drill(binary, root, data, port, url, revision):
    """Check an offline snapshot of the disposable cluster created by main."""
    import psycopg

    snapshot = copytree(data, root / "snapshot")
    restored = copytree(snapshot, root / "restored")
    ctl = [binary / "pg_ctl", "-D", restored, "-w"]
    options = ["-o", f"-h 127.0.0.1 -p {port}", "start"]
    subprocess.run([*ctl, "-l", root / "restored.log", *options], check=True)
    try:
        with psycopg.connect(url) as db:
            if db.execute("SELECT version_num FROM alembic_version").fetchone() != revision:
                raise RuntimeError("Restored revision differs")
            if db.execute("SELECT * FROM restore_probe").fetchall() != [(2, 1, 7)]:
                raise RuntimeError("Restored probe differs")
            print("Restored revision and synthetic counts verified:", revision[0])
    finally:
        subprocess.run([*ctl, "-m", "fast", "stop"], check=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
