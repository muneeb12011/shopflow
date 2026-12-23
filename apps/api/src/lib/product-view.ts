import { categoriesTable, db, productsTable } from "@shopflow/db";
import { min } from "drizzle-orm";

/** Columns every product response is built from. Join categoriesTable to use it. */
export const productColumns = {
  id: productsTable.id,
  name: productsTable.name,
  description: productsTable.description,
  price: productsTable.price,
  originalPrice: productsTable.originalPrice,
  imageUrl: productsTable.imageUrl,
  images: productsTable.images,
  categoryId: productsTable.categoryId,
  category: categoriesTable.name,
  rating: productsTable.rating,
  reviewCount: productsTable.reviewCount,
  inStock: productsTable.inStock,
  stockCount: productsTable.stockCount,
  isFeatured: productsTable.isFeatured,
  isNew: productsTable.isNew,
  tags: productsTable.tags,
  createdAt: productsTable.createdAt,
};

/** The catalogue holds some products more than once. Lists show only the first copy of each. */
export const firstCopies = () =>
  db
    .select({ id: min(productsTable.id) })
    .from(productsTable)
    .groupBy(productsTable.name, productsTable.categoryId);

/** Photos Unsplash has since taken down, and what stands in for them. */
const replacedPhotos: Record<string, string> = {
  "photo-1593359677879-a4bb92f4a833": "https://images.unsplash.com/photo-1461151304267-38535e780c79?w=400",
  "photo-1580301762395-b1f9b9a7e2b0": "https://images.unsplash.com/photo-1617325247661-675ab4b64ae2?w=400",
};
const livePhoto = (url: string) => replacedPhotos[url.match(/photo-[\w-]+/)?.[0] ?? ""] ?? url;

type ProductRow = typeof productsTable.$inferSelect & { category: string };

/** Postgres returns decimals as strings; the API contract promises numbers. */
export function toProduct(row: ProductRow) {
  return {
    ...row,
    imageUrl: livePhoto(row.imageUrl),
    images: row.images.map(livePhoto),
    price: Number(row.price),
    originalPrice: row.originalPrice === null ? null : Number(row.originalPrice),
    rating: Number(row.rating),
    createdAt: row.createdAt.toISOString(),
  };
}
