"""Run selected pytest files against a fresh loopback-only PostgreSQL cluster."""
import os
from pathlib import Path
import secrets
import socket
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
            files = sys.argv[1:] or ["tests/test_commerce_orders.py", "tests/test_commerce_payments.py",
                                     "tests/test_commerce_reliability.py"]
            return subprocess.call([sys.executable, "-m", "pytest", "-o", "addopts=", "-q", "--tb=short", *files], env=env)
        finally:
            subprocess.run([*ctl, "-m", "fast", "stop"], check=True)


if __name__ == "__main__":
    raise SystemExit(main())
