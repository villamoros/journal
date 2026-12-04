import "server-only";

import type { PoolClient } from "pg";

// The caller holds the account lock and has persisted the Clerk deletion tombstone.
export async function removeAccountData(client: PoolClient, userId: string) {
  await client.query("DELETE FROM reader_series_follows WHERE user_id = $1", [userId]);
  const reader = await client.query("DELETE FROM reader_state WHERE clerk_user_id = $1", [userId]);
  const entries = await client.query(`
    UPDATE community_entries SET status = 'deleted', author_id = '[deleted]', author_name = '',
      title = NULL, body = '', tags = '[]', edited_at = NULL WHERE author_id = $1
  `, [userId]);
  await client.query("DELETE FROM reader_notifications WHERE user_id = $1", [userId]);
  await client.query(`DELETE FROM community_reports WHERE reporter_id = $1`, [userId]);
  await client.query(`UPDATE community_audit SET actor_id = '[deleted]', reason = '' WHERE actor_id = $1`, [userId]);
  await client.query("DELETE FROM community_rate WHERE actor_id = $1", [userId]);
  // Retain consent evidence, but break the link from account receipts to the active browser.
  const receipts = await client.query(`
    UPDATE privacy_receipts SET clerk_user_id = NULL,
      browser_digest = CASE WHEN scope = 'account' THEN 'detached:' || id::text ELSE browser_digest END
    WHERE clerk_user_id = $1
  `, [userId]);
  await client.query(`
    UPDATE webhook_events SET metadata = metadata - 'clerk_user_id'
    WHERE provider = 'clerk' AND metadata->>'clerk_user_id' = $1
  `, [userId]);
  return { readerStates: reader.rowCount ?? 0, communityEntries: entries.rowCount ?? 0, receipts: receipts.rowCount ?? 0 };
}
