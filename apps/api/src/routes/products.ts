import {
  GetProductParams,
  GetRelatedProductsParams,
  ListProductsQueryParams,
} from "@shopflow/api-schema";
import { categoriesTable, db, productsTable } from "@shopflow/db";
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, ne, or, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { firstCopies, productColumns, toProduct } from "../lib/product-view";

const router: IRouter = Router();

const selectProducts = () =>
  db
    .select(productColumns)
    .from(productsTable)
    .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id));

const orderings = {
  price_asc: asc(productsTable.price),
  price_desc: desc(productsTable.price),
  popular: desc(productsTable.reviewCount),
  newest: desc(productsTable.createdAt),
};

router.get("/products", async (req, res) => {
  const parsed = ListProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid filters" });
    return;
  }
  const { category, search, minPrice, maxPrice, sort } = parsed.data;
  // Escape LIKE wildcards so a search for "100%" means exactly that.
  const term = search?.trim() ? `%${search.trim().replace(/[\\%_]/g, "\\$&")}%` : null;

  const rows = await selectProducts()
    .where(
      and(
        inArray(productsTable.id, firstCopies()),
        category ? eq(categoriesTable.slug, category) : undefined,
        term
          ? or(
              ilike(productsTable.name, term),
              ilike(productsTable.description, term),
              ilike(categoriesTable.name, term),
            )
          : undefined,
        minPrice === undefined ? undefined : gte(productsTable.price, String(minPrice)),
        maxPrice === undefined ? undefined : lte(productsTable.price, String(maxPrice)),
      ),
    )
    // Seeded rows share a timestamp, so the id keeps the order stable.
    .orderBy(orderings[sort ?? "newest"], desc(productsTable.id));

  res.json(rows.map(toProduct));
});

router.get("/products/featured", async (_req, res) => {
  const rows = await selectProducts()
    .where(and(eq(productsTable.isFeatured, true), inArray(productsTable.id, firstCopies())))
    .orderBy(desc(productsTable.reviewCount))
    .limit(6);
  res.json(rows.map(toProduct));
});

router.get("/products/stats", async (_req, res) => {
  const [[products], [categories]] = await Promise.all([
    db
      .select({
        total: count(),
        featured: sql<number>`count(*) filter (where ${productsTable.isFeatured})`.mapWith(Number),
        avgRating: sql<number>`coalesce(round(avg(${productsTable.rating}), 1), 0)`.mapWith(Number),
      })
      .from(productsTable)
      .where(inArray(productsTable.id, firstCopies())),
    db.select({ total: count() }).from(categoriesTable),
  ]);

  res.json({
    totalProducts: products.total,
    totalCategories: categories.total,
    featuredCount: products.featured,
    avgRating: products.avgRating,
  });
});

router.get("/products/:id", async (req, res) => {
  const parsed = GetProductParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [row] = await selectProducts().where(eq(productsTable.id, parsed.data.id));
  if (!row) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(toProduct(row));
});

router.get("/products/:id/related", async (req, res) => {
  const parsed = GetRelatedProductsParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [source] = await db
    .select({ categoryId: productsTable.categoryId, name: productsTable.name })
    .from(productsTable)
    .where(eq(productsTable.id, parsed.data.id));
  if (!source) {
    res.json([]);
    return;
  }
  const rows = await selectProducts()
    .where(
      and(
        eq(productsTable.categoryId, source.categoryId),
        ne(productsTable.name, source.name),
        inArray(productsTable.id, firstCopies()),
      ),
    )
    .orderBy(desc(productsTable.reviewCount))
    .limit(4);
  res.json(rows.map(toProduct));
});

export default router;
