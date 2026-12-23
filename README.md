# ShopFlow

An online shop for electronics, fashion, sport, home, beauty and furniture. The home page is a 3D ribbon of the real catalogue that you can pull, spin and tap.

Live at [shopflow-ashy.vercel.app](https://shopflow-ashy.vercel.app).

## Layout

```
api/                  Vercel function. Hands every /api request to apps/api
apps/
  shop/               The storefront (React, Vite, Tailwind, three.js)
    src/pages/        One file per page
    src/components/   Shared pieces: ribbon, flowing type, cards, navigation
    src/hooks/        Bag, saved products, theme
    src/lib/          Formatting, photos, category colours, motion
    src/data/         Journal articles and stores
  api/                The API (Express)
    src/routes/       products, categories, cart, health
packages/
  db/                 Database schema, connection, demo catalogue
  api-spec/           openapi.yaml, the source of the two packages below
  api-client/         React Query hooks used by the shop (generated)
  api-schema/         Request validation used by the API (generated)
```

## Run it locally

You need Node 22 or newer, pnpm and a Postgres database.

```bash
pnpm install
cp .env.example .env    # then set DATABASE_URL
pnpm db:push            # create the tables
pnpm db:seed            # add the demo catalogue; safe to run again
pnpm dev                # shop on :3000, API on :8080
```

`pnpm typecheck` and `pnpm build` check everything.

After changing `packages/api-spec/openapi.yaml`, run `pnpm --filter @shopflow/api-spec run codegen`.

## Deploy

Vercel builds the repo from `vercel.json`. The only environment variable it needs is `DATABASE_URL`.

The API exports the Express app itself. Don't wrap it in `serverless-http`: that adapter is for AWS Lambda and makes every request on Vercel hang until it times out.

## Good to know

- Each visitor's bag is tied to a cookie and lasts 30 days.
- Checkout is not connected to a payment provider yet.
- Category colours live in `apps/shop/src/lib/worlds.ts`. A new category works without one, but looks best with its own.
