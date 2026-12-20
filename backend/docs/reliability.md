# Commerce reliability checks

## Connection budget

Each backend worker uses one SQLAlchemy pool. The optional environment settings below take effect on restart.

| Setting | Default | Allowed | Meaning |
| --- | ---: | --- | --- |
| DB_POOL_SIZE | 5 | 1–100 | Maximum connections retained per worker |
| DB_MAX_OVERFLOW | 0 | 0–100 | Extra temporary connections per worker |
| DB_POOL_TIMEOUT_SECONDS | 5 | 1–60 | Maximum wait to borrow a busy connection |

For example, two workers on each of two instances with defaults can borrow up to 20 connections. Include background workers, deployment overlap, migrations and other applications when comparing with the database budget. Reserve headroom for operations. Increase limits only after measuring checkout latency, pool waits and database utilisation on the target host. Pool waiting, connection setup and SQL execution are separate. The pool timeout is not a request deadline.

When the pool is exhausted the API returns HTTP 503 with DATABASE_UNAVAILABLE. Reuse the original request key and body on retries. If the outcome of a payment is uncertain, retrieve the order and recover the pending attempt. A browser return never confirms payment. Escalate repeated failures and reconcile payment evidence before fulfilling an order.

## Run locally

Use a non-administrator account, the backend development environment and a local PostgreSQL installation with initdb, pg_ctl and postgres on the same binary path. Run from backend. The following Windows example assumes PostgreSQL 17. Set the actual binary directory on your computer.

```powershell
$env:PG_TEST_BIN = 'C:\Program Files\PostgreSQL\17\bin'
.\.venv\Scripts\python.exe tests/run_local_commerce.py
.\.venv\Scripts\python.exe tests/run_local_commerce.py tests
```

The first command after configuration exercises orders, payments and reliability. The second runs the full suite. The launcher creates a temporary password-protected cluster under .pytest_cache, binds to IPv4 loopback on a free port, overrides both database URLs for the test process, disables live provider and Neon suites, and stops the cluster on exit. The test harness creates a separate schema per test module using current ORM metadata. It does not test upgrades of an existing database. Do not use the remote database opt-in for these reliability cases.

## Interpreting results

The local harness uses four connections, no overflow and a two-second wait. Requests run against FastAPI in process. Bachs responses are simulated. The tests check the following outcomes.

- Twelve competing orders receive three holds for three pieces. Eight retries using one order key share a single hold.
- One website checkout and five staff deposits compete for one piece. Exactly one succeeds.
- Six independent collections of the same remaining amount produce a single balance entry.
- Eight signed deliveries for one charge produce one receipt and one stock deduction, even with different event IDs.
- An injected database exception after flushing stock changes rolls back the event and preserves the hold. Redelivery succeeds once.
- Four distinct PostgreSQL connections are occupied. Another checkout receives a safe 503, then succeeds with the same key once the pool recovers.

These checks establish transaction outcomes for these scenarios. They do not measure sustained traffic, network delays, cross-instance throughput, database failover or live provider delivery. Before launch, test a representative dataset on an isolated deployment with real worker counts and record latency percentiles, throughput, timeout rates and final stock and receipt counts.
