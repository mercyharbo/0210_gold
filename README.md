# 0210 Gold

A jewellery storefront and operations dashboard. Customers can browse products, check out as guests or account holders, and track orders. Staff can update gold prices, record offline sales and review stock movements.

[Project case study](https://www.codewithmercy.codes/work/0210-gold) · [API setup](backend/README.md) · [Inventory guide](backend/docs/inventory.md)

## How checkout handles a missing profile

A shopper may be signed out, or the account service may be unavailable. Both can leave the checkout without a profile. The distinction matters because an account holder should have a chance to recover their session.

1. The [identity helper](lib/commerce/checkout-state.ts) permits guest checkout when there is no profile and the API returns `401` with `UNAUTHENTICATED`. Other errors leave checkout unready.
2. The [checkout form](app/%28index%29/checkout/checkout-form.tsx) waits for the cart and account lookup. For signed-in shoppers, it fills in profile details while preserving edits to the recipient name and phone number.
3. React Hook Form runs the [Zod schema](lib/validations/checkout-details.ts) on blur. The [Next.js API route](app/api/%5B%5B...path%5D%5D/route.ts) forwards requests to FastAPI.

## Run locally

Use Node.js 22, pnpm and Python 3.12. From the repository root, install the frontend dependencies with `pnpm install`.

Copy [the environment template](.env.example) to `.env.local`. Set `BACKEND_URL=http://127.0.0.1:8000` and follow the [backend setup](backend/README.md#local-setup) for the virtual environment, development database, migrations and authentication. Use test credentials for payment integrations.

Start the API in one terminal from `backend/` with its virtual environment active.

```sh
python -m app
```

In a second terminal, run `pnpm dev` from the repository root. Open the [storefront](http://localhost:4000), then check [API health through Next.js](http://localhost:4000/api/health) and the [local API reference](http://127.0.0.1:8000/docs).

## Verify changes

- Run `pnpm lint`, `pnpm typecheck` and `pnpm build` from the root.
- After an API contract change, start the local API and run `pnpm api:types`. Review the diff in `types/api-schema.d.ts`.
- For checkout changes, compare a signed-out visit with a failed account lookup. Only the signed-out visit should proceed as a guest.
