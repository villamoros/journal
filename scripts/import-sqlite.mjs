import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { Client } from "pg";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd(), true);
const sources = [
  { name: "community-v1", file: process.env.JOURNAL_COMMUNITY_DB_PATH || ".journal-data/community.sqlite", tables: {
    community_entries: ["id", "kind", "locale", "title", "body", "author_id", "author_name", "tags", "created_at", "edited_at", "status", "parent_id", "article_id", "article_slug"],
    community_reports: ["entry_id", "reporter_id", "reason", "created_at", "resolved_at"],
    community_audit: ["id", "entry_id", "actor_id", "decision", "reason", "created_at"],
  } },
  { name: "studio-v1", file: process.env.JOURNAL_STUDIO_DB_PATH || ".journal-data/studio.sqlite", tables: {
    newsletter_drafts: ["id", "title", "subject_es", "subject_en", "body_es", "body_en", "revision"],
    editorial_plans: ["id", "title", "day", "language"],
  } },
];
const apply = process.argv.includes("--apply");
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (apply && !url) throw new Error("Configure the target database URL before importing.");
const client = apply ? new Client({ connectionString: url, connectionTimeoutMillis: 10000 }) : null;

try {
  await client?.connect();
  await client?.query("BEGIN");
  for (const source of sources) {
    if (!existsSync(source.file)) {
      console.log(`${source.name}: file not found`);
      continue;
    }
    const sqlite = new DatabaseSync(source.file, { readOnly: true });
    try {
      sqlite.exec("BEGIN");
      const tables = Object.entries(source.tables);
      const found = tables.filter(([table]) => sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));
      if (found.length !== tables.length) throw new Error(`Incomplete SQLite schema: ${source.name}`);
      const counts = found.map(([table]) => ({ table, count: sqlite.prepare(`SELECT count(*) AS total FROM ${table}`).get().total }));
      console.log(source.name, JSON.stringify(counts));
      if (!client || counts.every(({ count }) => count === 0)) continue;
      const marker = await client.query("INSERT INTO journal_imports (source) VALUES ($1) ON CONFLICT DO NOTHING", [source.name]);
      if (!marker.rowCount) {
        console.log(`${source.name}: previously imported`);
        continue;
      }
      for (const [table, columns] of found) {
        const names = columns.join(", ");
        const order = table === "newsletter_drafts" ? " ORDER BY rowid" : "";
        const statement = `INSERT INTO ${table} (${names}) VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")}) ON CONFLICT DO NOTHING`;
        for (const row of sqlite.prepare(`SELECT ${names} FROM ${table}${order}`).iterate()) {
          await client.query(statement, columns.map((name) => row[name]));
        }
      }
    } finally {
      sqlite.close();
    }
  }
  await client?.query("COMMIT");
  console.log(apply ? "Import committed." : "Dry run. Run with --apply to transfer records.");
} catch (error) {
  await client?.query("ROLLBACK").catch(() => {});
  console.error("SQLite import failed", error.code ?? error.name);
  process.exitCode = 1;
} finally {
  await client?.end();
}
