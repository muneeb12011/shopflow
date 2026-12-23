// Fills a database with the demo catalogue. Safe to run again: products that
// already exist (matched by name) are left alone and nothing is deleted.
// corrections.json renames early products whose photo and text did not match.
import { readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");

const categories = [
  ["Electronics", "electronics"],
  ["Fashion", "fashion"],
  ["Sports", "sports"],
  ["Home & Living", "home-living"],
  ["Beauty", "beauty"],
  ["Furniture", "furniture"],
];
const products = JSON.parse(await readFile(new URL("./products.json", import.meta.url), "utf8"));

const corrections = JSON.parse(await readFile(new URL("./corrections.json", import.meta.url), "utf8"));

const client = new pg.Client({
  connectionString: url,
  ssl: /@?(localhost|127\.0\.0\.1)[:/]/.test(url) ? false : { rejectUnauthorized: false },
});
await client.connect();
try {
  await client.query("begin");
  for (const [name, slug] of categories) {
    await client.query(
      "insert into categories (name, slug) values ($1, $2) on conflict (slug) do nothing",
      [name, slug],
    );
  }
  let corrected = 0;
  for (const c of corrections) {
    const { rowCount } = await client.query(
      `update products set name = $2, description = $3, image_url = $4, images = $5
       where name = $1 and (name, description, image_url) is distinct from ($2, $3, $4)`,
      [c.was, c.name, c.description, c.image_url, JSON.stringify([c.image_url])],
    );
    corrected += rowCount;
  }
  let added = 0;
  for (const p of products) {
    const { rowCount } = await client.query(
      `insert into products
         (name, description, price, original_price, image_url, images, category_id,
          rating, review_count, in_stock, stock_count, is_featured, is_new, tags)
       select $1::text, $2, $3, $4, $5, $6, c.id, $7, $8, $9, $10, $11, $12, $13
       from categories c
       where c.slug = $14 and not exists (select 1 from products where name = $1::text)`,
      [
        p.name, p.description, p.price, p.original_price, p.image_url,
        JSON.stringify([p.image_url]), p.rating, p.review_count, p.in_stock,
        p.stock_count, p.is_featured, p.is_new, JSON.stringify(p.tags), p.category,
      ],
    );
    added += rowCount;
  }
  await client.query("commit");
  console.log(`Added ${added} products, ${products.length - added} were already there, ${corrected} rows corrected.`);
} catch (err) {
  await client.query("rollback");
  throw err;
} finally {
  await client.end();
}
