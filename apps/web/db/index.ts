import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"

import { schema } from "./schema"

const globalForDb = globalThis as unknown as {
  ozaPool?: Pool
}

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set")
  }

  if (!globalForDb.ozaPool) {
    globalForDb.ozaPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      keepAlive: true,
    })
  }

  return globalForDb.ozaPool
}

export const db = drizzle(getPool(), { schema })
