import {
  AddToCartBody,
  RemoveFromCartParams,
  UpdateCartItemBody,
  UpdateCartItemParams,
} from "@shopflow/api-schema";
import { cartItemsTable, categoriesTable, db, productsTable } from "@shopflow/db";
import { and, asc, eq } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import { productColumns, toProduct } from "../lib/product-view";

const router: IRouter = Router();

const CART_COOKIE = "shopflow_cart";
const CART_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** The visitor's own cart id, or null when they have not started a cart yet. */
function readCartId(req: Request): string | null {
  const value: unknown = req.cookies?.[CART_COOKIE];
  return typeof value === "string" && UUID.test(value) ? value : null;
}

function ensureCartId(req: Request, res: Response): string {
  const id = readCartId(req) ?? randomUUID();
  res.cookie(CART_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: CART_COOKIE_MAX_AGE,
    path: "/",
  });
  return id;
}

async function getCart(cartId: string | null) {
  if (!cartId) return { items: [], totalItems: 0, subtotal: 0 };

  const rows = await db
    .select({ quantity: cartItemsTable.quantity, product: productColumns })
    .from(cartItemsTable)
    .innerJoin(productsTable, eq(cartItemsTable.productId, productsTable.id))
    .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(eq(cartItemsTable.sessionId, cartId))
    .orderBy(asc(cartItemsTable.id));

  const items = rows.map(({ quantity, product }) => ({
    productId: product.id,
    quantity,
    product: toProduct(product),
  }));
  const cents = items.reduce(
    (sum, item) => sum + Math.round(item.product.price * 100) * item.quantity,
    0,
  );
  return {
    items,
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: cents / 100,
  };
}

const cartLine = (cartId: string, productId: number) =>
  and(eq(cartItemsTable.sessionId, cartId), eq(cartItemsTable.productId, productId));

router.get("/cart", async (req, res) => {
  res.json(await getCart(readCartId(req)));
});

router.post("/cart", async (req, res) => {
  const body = AddToCartBody.safeParse(req.body);
  if (!body.success || !Number.isInteger(body.data.quantity) || body.data.quantity < 1) {
    res.status(400).json({ error: "Invalid body" });
    return;
  }
  const { productId, quantity } = body.data;

  const [product] = await db
    .select({ inStock: productsTable.inStock, stockCount: productsTable.stockCount })
    .from(productsTable)
    .where(eq(productsTable.id, productId));
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  if (!product.inStock || product.stockCount < 1) {
    res.status(409).json({ error: "Out of stock" });
    return;
  }

  const cartId = ensureCartId(req, res);
  const [existing] = await db
    .select({ quantity: cartItemsTable.quantity })
    .from(cartItemsTable)
    .where(cartLine(cartId, productId));
  const next = Math.min(product.stockCount, (existing?.quantity ?? 0) + quantity);

  if (existing) {
    await db.update(cartItemsTable).set({ quantity: next }).where(cartLine(cartId, productId));
  } else {
    await db.insert(cartItemsTable).values({ sessionId: cartId, productId, quantity: next });
  }
  res.json(await getCart(cartId));
});

router.put("/cart/:productId", async (req, res) => {
  const params = UpdateCartItemParams.safeParse(req.params);
  const body = UpdateCartItemBody.safeParse(req.body);
  if (!params.success || !body.success || !Number.isInteger(body.data.quantity)) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  const { productId } = params.data;
  const cartId = readCartId(req);

  if (cartId && body.data.quantity <= 0) {
    await db.delete(cartItemsTable).where(cartLine(cartId, productId));
  } else if (cartId) {
    const [product] = await db
      .select({ stockCount: productsTable.stockCount })
      .from(productsTable)
      .where(eq(productsTable.id, productId));
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    await db
      .update(cartItemsTable)
      .set({ quantity: Math.max(1, Math.min(product.stockCount, body.data.quantity)) })
      .where(cartLine(cartId, productId));
  }
  res.json(await getCart(cartId));
});

router.delete("/cart/:productId", async (req, res) => {
  const params = RemoveFromCartParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const cartId = readCartId(req);
  if (cartId) {
    await db.delete(cartItemsTable).where(cartLine(cartId, params.data.productId));
  }
  res.json(await getCart(cartId));
});

export default router;
