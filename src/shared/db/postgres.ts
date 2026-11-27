import "server-only";

import { Pool, type PoolClient } from "pg";

let pool: Pool | undefined;

export function postgres() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error("postgres_not_configured");
  if (!pool) {
    pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000, allowExitOnIdle: true });
    pool.on("error", () => console.error("Idle PostgreSQL connection failed"));
  }
  return pool;
}

export async function transaction<T>(db: Pool, work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    const value = await work(client);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { discard = true; }
    throw error;
  } finally {
    client.release(discard);
  }
}
