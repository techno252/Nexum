import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Reuse one pool across hot reloads in development.
const store = globalThis as unknown as { nexumSql?: ReturnType<typeof postgres> };

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  return postgres(url, { max: 10 });
}

export const sqlClient = (store.nexumSql ??= connect());
export const db = drizzle(sqlClient, { schema });
export { schema };
