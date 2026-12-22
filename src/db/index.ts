import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

// Kein Standardpasswort. Während des Builds (NEXT_PHASE) ist die Variable nicht gesetzt und wird nicht benötigt.
const connectionString = process.env.DATABASE_URL;
if (!connectionString && process.env.NEXT_PHASE !== "phase-production-build") {
  throw new Error("DATABASE_URL ist nicht gesetzt.");
}

declare global {
  var __gartenPgPool: Pool | undefined;
}

export const pool =
  globalThis.__gartenPgPool ??
  new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 3000,
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__gartenPgPool = pool;
}

export const db = drizzle(pool, { schema });

export async function checkDatabaseHealth(): Promise<{
  ok: boolean;
  latencyMs?: number;
  error?: string;
}> {
  const started = Date.now();
  try {
    await db.execute(sql`SELECT 1`);
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unbekannter DB-Fehler",
    };
  }
}
