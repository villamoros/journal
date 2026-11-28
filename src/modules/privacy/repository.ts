import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { postgres } from "@/shared/db/postgres";
import { COOKIE_MAX_AGE, LEGAL_VERSION, type CookieDecision, type PrivacyCommand } from "./contracts";

export const newPrivacyToken = () => randomBytes(32).toString("base64url");
export const validPrivacyToken = (value?: string) => value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export function createPrivacyRepository(db: ReturnType<typeof postgres>) {
  return {
    async record(token: string, userId: string | null, command: PrivacyCommand) {
      const decision = command.scope === "cookies" ? command.decision : "authorized";
      await db.query(`INSERT INTO privacy_receipts (id, browser_digest, clerk_user_id, scope, decision, version, locale, surface)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`, [randomUUID(), digest(token), userId, command.scope, decision, command.version, command.locale, command.surface]);
    },
    async cookies(token: string) {
      const result = await db.query<{ decision: CookieDecision }>(`
        SELECT decision FROM privacy_receipts WHERE browser_digest = $1 AND scope = 'cookies' AND version = $2
          AND recorded_at >= now() - $3::double precision * interval '1 second'
        ORDER BY recorded_at DESC, id DESC LIMIT 1
      `, [digest(token), LEGAL_VERSION, COOKIE_MAX_AGE]);
      return result.rows[0]?.decision ?? null;
    },
    async pendingAccount(token: string) {
      const result = await db.query<{ clerk_user_id: string | null }>(`SELECT clerk_user_id FROM privacy_receipts WHERE browser_digest = $1
        AND scope = 'account' AND version = $2 AND recorded_at >= now() - interval '45 minutes'
        ORDER BY recorded_at DESC, id DESC LIMIT 1`, [digest(token), LEGAL_VERSION]);
      return result.rows[0]?.clerk_user_id === null;
    },
    async account(userId: string, token?: string) {
      const accepted = await db.query(`SELECT 1 FROM privacy_receipts
        WHERE clerk_user_id = $1 AND scope = 'account' AND version = $2 LIMIT 1`, [userId, LEGAL_VERSION]);
      if (accepted.rowCount || !token) return Boolean(accepted.rowCount);
      const claimed = await db.query(`UPDATE privacy_receipts SET clerk_user_id = $1
        WHERE id = (SELECT id FROM privacy_receipts WHERE browser_digest = $2 AND scope = 'account'
          AND version = $3 AND recorded_at >= now() - interval '45 minutes'
          ORDER BY recorded_at DESC, id DESC LIMIT 1)
        AND (clerk_user_id IS NULL OR clerk_user_id = $1)
        RETURNING id`, [userId, digest(token), LEGAL_VERSION]);
      return Boolean(claimed.rowCount);
    },
    async list(page: number, scope?: "account" | "cookies") {
      const result = await db.query<{ id: string; browser: string; clerk_user_id: string | null; scope: string; decision: string; version: string; locale: string; surface: string; recorded_at: Date }>(`
        SELECT id, left(browser_digest, 12) AS browser, clerk_user_id, scope, decision, version, locale, surface, recorded_at
        FROM privacy_receipts WHERE ($1::text IS NULL OR scope = $1)
        ORDER BY recorded_at DESC, id DESC LIMIT 26 OFFSET $2
      `, [scope ?? null, (page - 1) * 25]);
      return { entries: result.rows.slice(0, 25), hasNext: result.rows.length > 25 };
    },
  };
}

export const privacyRepository = () => createPrivacyRepository(postgres());
