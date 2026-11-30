import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Db = PostgresJsDatabase<typeof schema>;

// Reuse one connection pool across hot reloads in development.
const globalForDb = globalThis as unknown as { gbDb?: Db };

function createDb(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  }
  // Neon's pooled endpoint runs PgBouncer in transaction mode, which does not
  // support prepared statements. Serverless functions keep the pool small.
  const max = Math.max(1, Number(process.env.DATABASE_POOL_MAX) || 5);
  return drizzle(postgres(url, { max, prepare: false }), { schema });
}

function getDb(): Db {
  if (!globalForDb.gbDb) globalForDb.gbDb = createDb();
  return globalForDb.gbDb;
}

// Created on first use, not at import, so `next build` works without a
// database and a missing DATABASE_URL fails loudly at the first query.
export const db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
