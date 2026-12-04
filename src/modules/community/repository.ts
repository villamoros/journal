import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { transaction } from "@/shared/db/postgres";
import { isDeletedAccount, lockAccount } from "@/modules/identity/account-state";
import { notifyReply } from "@/modules/reader/notifications";

import { editWindowMs, CommunityError, type CommunityCommand, type CommunityEntry, type CommunityLocale, type CommunityQuery, type ModerationItem } from "./contracts";
export { CommunityError } from "./contracts";

const pageSize = 20;
type Actor = { id: string; name: string; owner: boolean };
type EditorialTarget = { id: string; title: string };


type Row = {
  id: string; kind: CommunityEntry["kind"]; locale: CommunityLocale; title: string | null; body: string;
  author_id: string; author_name: string; tags: string[]; created_at: string; edited_at: string | null;
  article_slug: string | null; status: "visible" | "hidden" | "deleted"; reply_count: number;
  parent_id: string | null;
};

export function createCommunityRepository(db: Pool) {

  function project(row: Row, viewerId: string | null, now = Date.now()): CommunityEntry {
    const own = viewerId !== null && row.author_id === viewerId;
    return {
      id: row.id, locale: row.locale, kind: row.kind, title: row.title,
      body: row.body, authorName: row.author_name, tags: row.tags,
      createdAt: Number(row.created_at), editedAt: row.edited_at === null ? null : Number(row.edited_at), articleSlug: row.article_slug,
      replyCount: row.reply_count ?? 0,
      canEdit: own && now - Number(row.created_at) <= editWindowMs,
      canRemove: own, canReport: viewerId !== null && !own,
    };
  }

  async function entryById(id: string, client?: PoolClient) {
    const lock = client ? " FOR UPDATE" : "";
    return (await (client ?? db).query<Row>("SELECT * FROM community_entries WHERE id = $1" + lock, [id])).rows[0];
  }

  async function visibleEntry(id: string, client?: PoolClient) {
    const entry = await entryById(id, client);
    if (!entry || entry.status !== "visible" || (entry.parent_id && (await entryById(entry.parent_id, client))?.status !== "visible")) {
      throw new CommunityError(404, "entry_missing");
    }
    return entry;
  }

  async function list(query: Exclude<CommunityQuery, { view: "moderation" }>, viewerId: string | null, articleId?: string) {
    const offset = (query.page - 1) * pageSize;
    if (query.view === "feed") {
      const rows = (await db.query(`
        SELECT entry.*, (SELECT count(*)::int FROM community_entries WHERE parent_id = entry.id AND status = 'visible') AS reply_count
        FROM community_entries AS entry WHERE entry.status = 'visible' AND entry.locale = $1
          AND entry.kind IN ('conversation','question','idea','resource')
          AND ($2::text IS NULL OR entry.kind = $3)
          AND ($4::text IS NULL OR entry.tags ?| ARRAY[$5::text])
        ORDER BY entry.created_at DESC, entry.id DESC LIMIT $6 OFFSET $7
      `, [query.locale, query.kind ?? null, query.kind ?? null, query.tag ?? null, query.tag ?? null, pageSize + 1, offset])).rows as Row[];
      return { entries: rows.slice(0, pageSize).map((row) => project(row, viewerId)), hasNext: rows.length > pageSize };
    }
    if (query.view === "thread") {
      const root = await visibleEntry(query.id);
      if (root.kind === "reply") throw new CommunityError(404, "thread_missing");
      const rows = (await db.query("SELECT * FROM community_entries WHERE parent_id = $1 AND status = 'visible' ORDER BY created_at, id LIMIT $2 OFFSET $3", [root.id, pageSize + 1, offset])).rows as Row[];
      return { thread: project(root, viewerId), entries: rows.slice(0, pageSize).map((row) => project(row, viewerId)), hasNext: rows.length > pageSize };
    }
    if (query.view === "mine" && !viewerId) throw new CommunityError(401, "sign_in_required");
    const rows = query.view === "mine"
      ? (await db.query("SELECT * FROM community_entries WHERE kind = 'comment' AND author_id = $1 AND status = 'visible' ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3", [viewerId, pageSize + 1, offset])).rows
      : (await db.query(`SELECT entry.*, (SELECT count(*)::int FROM community_entries WHERE parent_id = entry.id AND status = 'visible') AS reply_count
        FROM community_entries AS entry WHERE entry.kind = 'comment' AND entry.article_id = $1 AND entry.status = 'visible'
        ORDER BY entry.created_at DESC, entry.id DESC LIMIT $2 OFFSET $3`, [articleId ?? "", pageSize + 1, offset])).rows;
    return { entries: (rows as Row[]).slice(0, pageSize).map((row) => project(row, viewerId)), hasNext: rows.length > pageSize };
  }

  async function moderationQueue(actor: Actor, page: number) {
    if (!actor.owner) throw new CommunityError(403, "owner_required");
    const rows = (await db.query(`
      SELECT entry.* FROM community_entries AS entry WHERE entry.status <> 'deleted'
        AND (entry.status = 'hidden' OR EXISTS (SELECT 1 FROM community_reports WHERE entry_id = entry.id AND resolved_at IS NULL))
      ORDER BY entry.status DESC, entry.created_at DESC, entry.id DESC LIMIT $1 OFFSET $2
    `, [pageSize + 1, (page - 1) * pageSize])).rows as Row[];
    const entries: ModerationItem[] = await Promise.all(rows.slice(0, pageSize).map(async (row) => ({
      entry: { id: row.id, title: row.title, body: row.body, authorName: row.author_name },
      status: row.status === "hidden" ? "hidden" : "visible",
      reports: (await db.query(`SELECT reason, created_at AS "createdAt" FROM community_reports WHERE entry_id = $1 AND resolved_at IS NULL ORDER BY created_at LIMIT 30`, [row.id])).rows.map((report) => ({ reason: String(report.reason), createdAt: Number(report.createdAt) })),
    })));
    return { entries, hasNext: rows.length > pageSize };
  }

  async function insert(client: PoolClient, actor: Actor, input: Extract<CommunityCommand, { action: "publish" | "reply" | "comment" }>, now: number, editorial?: EditorialTarget) {
    const root = input.action === "reply" ? await visibleEntry(input.threadId, client) : null;
    if (root?.kind === "reply") throw new CommunityError(404, "thread_missing");
    if (input.action === "comment" && !editorial) throw new CommunityError(404, "article_missing");
    const duplicate = `
      SELECT id FROM community_entries
      WHERE author_id = $1 AND kind = $2 AND locale = $3 AND coalesce(parent_id, '') = $4
        AND coalesce(article_id, '') = $5 AND coalesce(title, '') = $6 AND body = $7 AND created_at > $8 LIMIT 1
    `;
    const kind = input.action === "publish" ? input.kind : input.action;
    const language = input.action === "reply" ? root!.locale : input.locale;
    const title = input.action === "publish" ? input.title : editorial?.title ?? null;
    if ((await client.query(duplicate, [actor.id, kind, language, root?.id ?? "", editorial?.id ?? "", title ?? "", input.body, now - 60_000])).rowCount) {
      throw new CommunityError(409, "duplicate_entry");
    }
    const id = randomUUID();
    await client.query(`
      INSERT INTO community_entries (id,kind,locale,title,body,author_id,author_name,tags,created_at,parent_id,article_id,article_slug)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
    `, [id, kind, language, title, input.body, actor.id, actor.name,
      JSON.stringify(input.action === "publish" ? input.tags : []), now, root?.id ?? null, editorial?.id ?? null,
      input.action === "comment" ? input.slug : null]);
    if (root && root.author_id !== actor.id) {
      await notifyReply(client, root.author_id, id, root.title ?? "", `/${root.locale}/comunidad/${root.id}`);
    }
    return id;
  }

  async function mutate(actor: Actor, input: CommunityCommand, editorial?: EditorialTarget, now = Date.now()): Promise<string> {
    if (input.action === "moderate" && !actor.owner) throw new CommunityError(403, "owner_required");
    return transaction(db, async (client) => {
      await lockAccount(client, actor.id);
      if (await isDeletedAccount(client, actor.id)) throw new CommunityError(403, "account_deleted");
      await client.query("DELETE FROM community_rate WHERE created_at <= $1", [now - 60_000]);
      const attempts = await client.query("SELECT count(*)::int AS total FROM community_rate WHERE actor_id = $1", [actor.id]);
      if (attempts.rows[0].total >= 12) throw new CommunityError(429, "rate_limited");
      await client.query("INSERT INTO community_rate VALUES ($1, $2)", [actor.id, now]);
      return apply(client, actor, input, now, editorial);
    });
  }

  async function apply(client: PoolClient, actor: Actor, input: CommunityCommand, now: number, editorial?: EditorialTarget) {
    if (input.action === "publish" || input.action === "reply" || input.action === "comment") return insert(client, actor, input, now, editorial);
    if (input.action === "moderate") {
      const entry = await entryById(input.id, client);
      if (!entry || entry.status === "deleted") throw new CommunityError(404, "entry_missing");
      if (input.decision === "hide" && entry.status === "visible") {
        await client.query("UPDATE community_entries SET status = 'hidden' WHERE id = $1", [entry.id]);
      } else if (input.decision === "restore" && entry.status === "hidden") {
        await client.query("UPDATE community_entries SET status = 'visible' WHERE id = $1", [entry.id]);
      } else if (input.decision !== "dismiss" ||
        !(await client.query("SELECT 1 FROM community_reports WHERE entry_id = $1 AND resolved_at IS NULL LIMIT 1", [entry.id])).rowCount) {
        throw new CommunityError(409, "already_reviewed");
      }
      await client.query("UPDATE community_reports SET resolved_at = $1 WHERE entry_id = $2 AND resolved_at IS NULL", [now, entry.id]);
      await client.query("INSERT INTO community_audit VALUES ($1, $2, $3, $4, $5, $6)", [randomUUID(), entry.id, actor.id, input.decision, input.reason, now]);
      return entry.id;
    }

    const entry = await visibleEntry(input.id, client);
    if (input.action === "report") {
      if (entry.author_id === actor.id) throw new CommunityError(403, "own_report");
      const result = await client.query("INSERT INTO community_reports (entry_id, reporter_id, reason, created_at) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING",
        [entry.id, actor.id, input.reason, now]);
      if (!result.rowCount) throw new CommunityError(409, "already_reported");
      return entry.id;
    }

    if (entry.author_id !== actor.id) throw new CommunityError(403, "not_author");
    if (input.action === "remove") {
      await client.query("UPDATE community_entries SET status = 'deleted' WHERE id = $1", [entry.id]);
      await client.query("UPDATE community_reports SET resolved_at = $1 WHERE entry_id = $2 AND resolved_at IS NULL", [now, entry.id]);
      return entry.id;
    }
    if (now - Number(entry.created_at) > editWindowMs) throw new CommunityError(409, "edit_window_closed");
    const title = entry.kind === "comment" || entry.kind === "reply" ? entry.title : input.title ?? entry.title;
    await client.query("UPDATE community_entries SET title = $1, body = $2, edited_at = $3 WHERE id = $4", [title, input.body, now, entry.id]);
    return entry.id;
  }

  async function activity(since: number, until: number) {
    return (await db.query(`
      SELECT to_char(to_timestamp(entry.created_at / 1000.0) AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS day,
        count(*) FILTER (WHERE entry.kind = 'comment')::int AS comments, count(*) FILTER (WHERE entry.kind = 'reply')::int AS replies,
        count(*) FILTER (WHERE entry.kind IN ('conversation','question','idea','resource'))::int AS threads
      FROM community_entries AS entry
      LEFT JOIN community_entries AS parent ON entry.parent_id = parent.id
      WHERE entry.created_at >= $1 AND entry.created_at < $2 AND entry.status = 'visible'
        AND (entry.parent_id IS NULL OR parent.status = 'visible')
      GROUP BY day ORDER BY day
    `, [since, until])).rows as { day: string; comments: number; replies: number; threads: number }[];
  }

  async function pendingReports() {
    const { rows } = await db.query<{ total: number }>(`
      SELECT count(*)::int AS total FROM community_reports AS report
      JOIN community_entries AS entry ON entry.id = report.entry_id
      WHERE report.resolved_at IS NULL AND entry.status <> 'deleted'
    `);
    return rows[0].total;
  }

  return { list, moderationQueue, mutate, activity, pendingReports };
}
