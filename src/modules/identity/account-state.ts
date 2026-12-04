import "server-only";

import type { PoolClient } from "pg";

export async function lockAccount(client: PoolClient, userId: string) {
  await client.query("SELECT pg_advisory_xact_lock(192333, hashtext($1))", [userId]);
}

export async function isDeletedAccount(client: PoolClient, userId: string) {
  return Boolean((await client.query("SELECT 1 FROM profiles WHERE clerk_user_id = $1 AND deleted", [userId])).rowCount);
}
