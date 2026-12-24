# ShopFlow

An online shop for electronics, fashion, sport, home, beauty and furniture, where the products move. Perfume sprays, the tent pitches itself and the coats can be tried on.

Live at [shopflow-ashy.vercel.app](https://shopflow-ashy.vercel.app).

![Six products from the shop in motion: a twirling dress, a perfume spraying, a tent, running sneakers, lit candles and a bed being made](docs/live-products.jpg)

## What's inside

- **The ribbon.** The home page opens on a 3D ribbon of the real catalogue. Pull it, tap it, or scroll and fly through a tunnel of categories.
- **Live products.** 30 products do in 3D what they do in real life. Drag to turn one, tap to play it again, or switch to the photo.
- **The fitting room.** A figure puts on the other 16 products: hoodies, suits, coats and jackets. Sleeves, buttons, ties and belts all move, and it can strut, spin and jump.
- **Yeah or nah.** A deck of favourites to fling left or right.
- **Everything a shop needs.** Search, filters, saved products, a bag, a journal, stores, an animated About page, and light and dark themes.

Every 3D model is drawn in code with three.js, so there are no model files to download. Visitors who prefer reduced motion get still versions, and browsers without WebGL get photos.

## Layout

```
api/                  Vercel function. Hands every /api request to apps/api
apps/
  shop/               The storefront (React, Vite, Tailwind, three.js)
    src/pages/        One file per page
    src/components/   Shared pieces: ribbon, flowing type, cards, navigation
    src/live/         The 3D products and what each one does
    src/fitting/      The fitting room: figure, clothes, fabrics, dressing
    src/hooks/        Bag, saved products, theme, when to start heavy 3D
    src/lib/          Formatting, photos, category colours, 3D quality
    src/data/         Journal articles, stores and the About page
  api/                The API (Express)
    src/routes/       products, categories, cart, health
packages/
  db/                 Database schema, connection, demo catalogue
  api-spec/           openapi.yaml, the source of the two packages below
  api-client/         React Query hooks used by the shop (generated)
  api-schema/         Request validation used by the API (generated)
docs/                 Pictures for this page
```

## Run it locally

You need Node 22 or 24, pnpm and a Postgres database.

```bash
pnpm install
cp .env.example .env    # then set DATABASE_URL
pnpm db:push            # create the tables
pnpm db:seed            # add the demo catalogue; safe to run again
pnpm dev                # shop on :3000, API on :8080
```

`pnpm typecheck` and `pnpm build` check everything.

After changing `packages/api-spec/openapi.yaml`, run `pnpm --filter @shopflow/api-spec run codegen`.

## Add a product that moves

1. Write its routine in the matching file in `apps/shop/src/live/`. It returns a model, a camera view and `play(t)`, which sets everything from the time in seconds. `kit.ts` has the shapes, materials and timing helpers.
2. Add it to `acts.ts`, then link it to the product's name in `catalogue.ts`.

For clothes the figure can wear, add the product's name to `apps/shop/src/fitting/wardrobe.ts` with its cut, fabric and colours.

Both match on the exact product name, so renaming a product in the database means renaming it there too. A product in neither list simply shows its photo.

## Keep it smooth

- Heavy 3D starts only once scrolling stops (`hooks/use-calm.ts`).
- When frames take too long, the 3D lowers its own sharpness (`lib/pace.ts`).
- Don't change a CSS variable on the page root every frame. It restyles the whole page.

## Deploy

Vercel builds the repo from `vercel.json`. The only environment variable it needs is `DATABASE_URL`. Pushing to GitHub does not deploy; run `vercel deploy --prod`.

The API exports the Express app itself. Don't wrap it in `serverless-http`: that adapter is for AWS Lambda and makes every request on Vercel hang until it times out.

## Good to know

- Each visitor's bag is tied to a cookie and lasts 30 days.
- The database, the API and the bag are real. The products, prices and reviews are a demo catalogue.
- Checkout is not connected to a payment provider yet.
- Category colours live in `apps/shop/src/lib/worlds.ts`. A new category works without one, but looks best with its own.
