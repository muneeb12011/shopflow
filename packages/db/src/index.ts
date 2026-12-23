import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
}

const isLocal = /@?(localhost|127\.0\.0\.1)[:/]/.test(connectionString);

export const pool = new pg.Pool({
  connectionString,
  // Hosted Postgres (Neon, Supabase) needs TLS; a local server usually has none.
  ssl: isLocal ? false : { rejectUnauthorized: false },
  // Fail well inside the function time limit instead of hanging the page.
  connectionTimeoutMillis: 8000,
  max: 5,
});

// Neon drops idle connections; without a listener that would crash the process.
pool.on("error", (err) => console.error("Idle database connection dropped:", err.message));

export const db = drizzle(pool, { schema });

export * from "./schema";
