import "server-only";

import type { Pool } from "pg";
import { transaction } from "@/shared/db/postgres";
import { DEFAULT_READER_STATE, stateSchema, updateReaderArticle, type ReaderCommand } from "./state";

export function createReaderRepository(db: Pool) {
  async function read(userId: string) {
    const result = await db.query("SELECT state, revision FROM reader_state WHERE clerk_user_id = $1", [userId]);
    const row = result.rows[0];
    return row ? { state: stateSchema.parse(row.state), revision: Number(row.revision) } : { state: DEFAULT_READER_STATE, revision: 0 };
  }

  function update(userId: string, command: ReaderCommand) {
    return transaction(db, async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(192333, hashtext($1))", [userId]);
      if ((await client.query("SELECT 1 FROM profiles WHERE clerk_user_id = $1 AND deleted", [userId])).rowCount) {
        throw new Error("reader_deleted");
      }
      const result = await client.query("SELECT state, revision FROM reader_state WHERE clerk_user_id = $1", [userId]);
      const row = result.rows[0];
      const state = row ? stateSchema.parse(row.state) : DEFAULT_READER_STATE;
      const revision = row ? Number(row.revision) : 0;
      if (command.action === "import" && row) return { state, revision };
      if (command.action === "article" && command.automatic && !state.preferences.trackReading) return { state, revision };
      const next = command.action === "import" ? command.state
        : command.action === "article" ? updateReaderArticle(state, command.article, command, Date.now())
          : { ...state, preferences: { ...state.preferences,
            ...(command.action === "theme" ? { theme: command.value } : { [command.key]: command.value }) } };
      if (next === state) return { state, revision };
      await client.query(`
        INSERT INTO reader_state (clerk_user_id, state, revision) VALUES ($1, $2, $3)
        ON CONFLICT (clerk_user_id) DO UPDATE SET state = excluded.state, revision = excluded.revision
      `, [userId, JSON.stringify(next), revision + 1]);
      return { state: next, revision: revision + 1 };
    });
  }
  return { read, update };
}
