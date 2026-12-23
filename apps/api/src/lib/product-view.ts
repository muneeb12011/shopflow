import { categoriesTable, productsTable } from "@shopflow/db";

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

type ProductRow = typeof productsTable.$inferSelect & { category: string };

/** Postgres returns decimals as strings; the API contract promises numbers. */
export function toProduct(row: ProductRow) {
  return {
    ...row,
    price: Number(row.price),
    originalPrice: row.originalPrice === null ? null : Number(row.originalPrice),
    rating: Number(row.rating),
    createdAt: row.createdAt.toISOString(),
  };
}
