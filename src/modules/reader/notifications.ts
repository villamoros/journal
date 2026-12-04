import "server-only";
import type { Pool, PoolClient } from "pg";
import { lockAccount, isDeletedAccount } from "@/modules/identity/account-state";
import { postgres, transaction } from "@/shared/db/postgres";

const visibleNotice = `(notification.kind = 'series' OR EXISTS (
  SELECT 1 FROM community_entries reply JOIN community_entries parent ON parent.id = reply.parent_id
  WHERE reply.id = notification.target_id AND reply.status = 'visible' AND parent.status = 'visible'
))`;

export async function listNotifications(userId: string, inbox: boolean, db: Pool = postgres()) {
  const [unread, items] = await Promise.all([
    db.query<{ count: number }>(`SELECT count(*)::int AS count FROM reader_notifications notification WHERE user_id = $1 AND read_at IS NULL AND ${visibleNotice}`, [userId]),
    inbox ? db.query(`SELECT id, kind, title, href, created_at AS "createdAt", read_at AS "readAt"
      FROM reader_notifications notification WHERE user_id = $1 AND ${visibleNotice} ORDER BY created_at DESC, id DESC LIMIT 25`, [userId]) : null,
  ]);
  return { unread: unread.rows[0].count, items: items?.rows ?? [] };
}

export async function readNotifications(userId: string, id: string | undefined, db: Pool = postgres()) {
  await db.query("UPDATE reader_notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND ($2::uuid IS NULL OR id = $2)", [userId, id ?? null]);
}

export async function followsSeries(userId: string, locale: string, key: string, db: Pool = postgres()) {
  return Boolean((await db.query("SELECT 1 FROM reader_series_follows WHERE user_id = $1 AND locale = $2 AND series_key = $3", [userId, locale, key])).rowCount);
}

export function setSeriesFollow(userId: string, locale: string, key: string, follow: boolean, db: Pool = postgres()) {
  return transaction(db, async (client) => {
    await lockAccount(client, userId);
    if (await isDeletedAccount(client, userId)) return false;
    if (follow) await client.query("INSERT INTO reader_series_follows VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [userId, key, locale]);
    else await client.query("DELETE FROM reader_series_follows WHERE user_id = $1 AND series_key = $2 AND locale = $3", [userId, key, locale]);
    return true;
  });
}

export function notifyReply(client: PoolClient, recipient: string, replyId: string, title: string, href: string) {
  return client.query(`INSERT INTO reader_notifications (user_id, kind, target_id, title, href)
    SELECT $1, 'reply', $2, $3, $4 WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE clerk_user_id = $1 AND deleted)`, [recipient, replyId, title, href]);
}

export function notifySeriesRelease(release: { editionId: string; locale: string; seriesKey: string; title: string; href: string }, db: Pool = postgres()) {
  const { editionId, locale, seriesKey, title, href } = release;
  return db.query(`WITH published AS (
    INSERT INTO series_publication_events VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING edition_id
  ), audience AS (
    SELECT follow.user_id, published.edition_id FROM published
    JOIN reader_series_follows follow ON follow.locale = $2 AND follow.series_key = $3
    WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE clerk_user_id = follow.user_id AND deleted)
    FOR KEY SHARE OF follow
  ) INSERT INTO reader_notifications (user_id, kind, target_id, title, href)
    SELECT user_id, 'series', edition_id, $4, $5 FROM audience`, [editionId, locale, seriesKey, title, href]);
}
