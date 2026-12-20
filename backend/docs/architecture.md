# Backend architecture and approved refactor

## Implemented foundation

The API is a Python/FastAPI modular monolith. Business code lives under
`app/modules/<domain>/`; provider-specific transport lives under `app/integrations/`.
The first structural checkpoint relocates existing behavior without changing the
public API, database schema, payment rules, or deployed infrastructure.

```text
app/
  main.py                       Application creation and HTTP middleware
  api/router.py                 Versioned router composition
  api/routes/health.py          Shared operational health endpoint
  core/                         Configuration, errors, logging, event-loop setup
  db/                           Session factory and SQLAlchemy metadata base
  models/__init__.py            Explicit model registry for Alembic
  schemas/                      Shared response envelope and health contracts
  integrations/                 Bachs, Neon Auth, object-storage adapters
  modules/
    catalog/                    Products, categories, options, banners, settings
    pricing/                    Price calculations and selected-weight validation
    inventory/                  Reservations, stock locking, consumption/release
    checkout/                   Quotes, guest ownership and checkout coordination
    orders/                     Order snapshots, ownership and history
    payments/                   Attempts, confirmation effects and reconciliation
    identity/                   Profiles, sessions, permissions and auth security
    customers/                  Account, addresses, wishlist and customer reads
    fulfilment/                 Recorded dispatch/delivery transitions
    reviews/                    Verified-purchase reviews and moderation
    notifications/              Recorded customer/admin notifications
    media/                      Managed upload lifecycle
    locations/                  Nigerian location API and bundled reference data
    reporting/                  Administrator overview queries
```

Modules contain focused `routes/`, `schemas/`, `services/`, `models/`, `docs/`
and `security/` packages only where needed. Existing small filenames are retained
to make relocation reviewable. OpenAPI examples move alongside their domains.
The location dataset belongs to its module and uses `importlib.resources` rather
than assuming a source-tree depth. `app.models` registers all tables; it does not
define duplicate persistence models.

## Responsibility and dependency rules

- Routers adapt HTTP inputs and call application services. Keep endpoint paths,
  operation IDs, authorization dependencies and response messages explicit.
- Schemas validate external contracts. Models declare persistence constraints.
- Services coordinate business operations. Reads stay bounded and page in SQL.
- Provider adapters do not own order state, authorization or transaction commits.
- Shared core/database infrastructure must not import domain routers or services.
- Cross-module calls use named services, schemas or models; never call another
  router. Existing cross-domain model groups remain intact in this checkpoint.
  Split them when the corresponding business schema is implemented, not by
  registering another copy of the same table.
- Retain one session per request/task and explicit transaction ownership. Never
  share an AsyncSession between concurrently running tasks. Do not relocate
  transaction commits merely to satisfy folder boundaries.
- Preserve database stock locks, durable idempotency, cookie/guest ownership,
  CSRF and verified Bachs confirmation. Keep money calculations server-side.
- Add no endpoint registries to the frontend proxy. Regenerate frontend types
  only when public contracts change during an authorized integration phase.
- Prefer focused files below 200 lines. Do not introduce generic repositories,
  extra service layers or a separate deployment for every module.

## Confirmed launch decisions

- Brand: 0210 Gold. Fashion expansion is a design requirement; launch merchandise
  remains jewellery until real fashion products are introduced.
- Website checkout takes full payment only. Staff may record offline deposits
  and later collections. Website instalments, pay on delivery, wallets and
  customer stored balances remain deferred.
- Published supplier-backed selections can be purchased before acceptance.
  Future availability must distinguish owned stock from supplier-backed sourcing.
  Do not claim supplier-backed listings are physical stock or unlimited inventory.
- Target process: verified payment, awaiting acceptance, accepted supplier order,
  receipt/weight inspection in Nigeria, branded packaging, customer dispatch,
  delivery. Report actual milestones only. The reported one-week delivery time
  still needs destination/start-point/exception policy confirmation.
- An unavailable paid order requires customer contact and refund resolution.
  Cancellation does not prove repayment. Refund capability and accounting need
  their own verified implementation; no arbitrary website mark-paid action.
- A later replacement-order feature may allocate a payment to an explicitly
  agreed replacement, collecting or refunding the difference. Never leave an
  unspecified spendable customer balance as a disguised wallet.
- Infrastructure budget is zero. Do not add paid services or promise unlimited
  capacity, uninterrupted availability or background execution on sleeping hosts.
- Existing records were described as test data. That is not authorization to
  delete remote records, reset identities or discard migration history.

## Backend milestone tracker

Use these six identifiers when reporting progress. Subtasks stay within their milestone. Deployment and website integration require separate authorization.

| ID | Scope | Status |
| --- | --- | --- |
| B01 | [Independent product variants, stock, SKUs and checkout](variants.md) | Implemented locally |
| B02 | [Gold market refresh, freshness and selling-rate approval](gold-market.md) | Implemented locally. Owner activation pending under B06. |
| B03 | [Security and abuse prevention](security.md) | Implemented locally |
| B04 | [Transactional notifications and retry history](order-email.md) | Implemented locally. Scheduling and live delivery verification remain under B05 and B06. |
| B05 | Performance, background jobs, operational monitoring, backups and sustained load | Pending |
| B06 | Final backend verification, deployed provider checks, contracts and launch readiness | Pending |

## Implementation details

| Checkpoint | Required work | Current status |
| --- | --- | --- |
| Structure | Domain ownership, provider separation, unchanged contracts | Implemented locally |
| Catalog | Category-family product codes, typed content, reusable guides, related selections | Implemented locally; see catalog-content.md |
| Variants | Fixed-price size and colour combinations, variant SKUs and checkout | Implemented locally. Existing gold ranges retain shared stock. |
| Gold pricing | Explicit purity configuration, fractional weights, audited manual rates, zero-default additions, approved selling-rate breakdown and private cost estimator | Implemented locally; see gold-pricing-v2.md |
| Rate automation | Scheduled gold and FX intake, expiry and reviewed publication | Implemented locally. See [B02](gold-market.md) for activation. |
| Availability | Supplier sourcing and physical stock | Implemented locally, including [external sales and adjustments](inventory.md) |
| Orders | Acceptance, procurement, inspection and packaging | Implemented locally. See [procurement](procurement.md) |
| Refunds | Full sandbox card refunds and transfer follow-up | Implemented locally. See [refunds](refunds.md) for verification gaps |
| Reliability | [PostgreSQL concurrency and recovery](reliability.md) | Local checks passed. Operational limits and deployment verification remain under B05 and B06. |
| Frontend/deployment | Contract generation, gradual UI integration, migration and deployment | Separate phase |

Before activating new price rules, confirm actual supplier rate/cost inputs,
markup rules, delivery coverage and whether the customer total is honoured
between customer payment and supplier payment. Do not invent profit percentages
or automatically apply a reference spot rate as a supplier quotation.

## Structural verification

The complete local OpenAPI document (including examples, security and messages),
PostgreSQL table DDL and indexes were compared with the checked-in pre-refactor
application: 71 paths, 26 tables and 38 indexes remained identical.

The isolated regression suite passed 265 tests; 51 opt-in database/provider tests
were skipped. Two baseline test mismatches were corrected: the cart fixture now
explicitly identifies a non-gold-option product, and the health test expects the
existing safe runtime error message. No production behavior changed for them.

This establishes structural compatibility, not traffic capacity or production
readiness. No live database, provider, browser or deployment verification occurred.

The production wheel built successfully using the already-declared isolated
Hatchling build dependencies. Archive checks confirmed the domain modules,
provider adapters and all 37 Nigerian state/FCT location records are included;
legacy service modules, environment files and bytecode are absent. The first
non-isolated build attempt lacked Hatchling; the isolated build resolved it
without changing the application's dependency declarations.

## References

- [FastAPI application composition](https://fastapi.tiangolo.com/tutorial/bigger-applications/)
- [FastAPI deployment concepts](https://fastapi.tiangolo.com/deployment/concepts/)
- [SQLAlchemy session concurrency](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html#using-asyncsession-with-concurrent-tasks)
- [PostgreSQL locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- [Transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)
