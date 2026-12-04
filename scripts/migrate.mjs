import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Client } from "pg";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd(), true);
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) throw new Error("Configure DATABASE_URL_UNPOOLED or DATABASE_URL.");

const directory = new URL("../db/migrations/", import.meta.url);
const files = (await readdir(directory)).filter((name) => /^\d+_.+\.sql$/.test(name)).sort();
const args = process.argv.slice(2);
const through = args[0] === "--through" && args.length === 2
  ? files.findIndex((name) => name.split("_", 1)[0] === args[1])
  : -1;
if (args.length && through === -1) throw new Error("Use --through followed by an existing migration number, for example 004.");
const selected = through === -1 ? files : files.slice(0, through + 1);
const client = new Client({ connectionString: url, connectionTimeoutMillis: 10000 });
try {
  await client.connect();
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(192331, 1)");
  await client.query("CREATE TABLE IF NOT EXISTS journal_migrations (name text PRIMARY KEY, checksum text NOT NULL)");
  for (const name of selected) {
    const sql = await readFile(new URL(name, directory), "utf8");
    const checksum = createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex");
    const previous = (await client.query("SELECT checksum FROM journal_migrations WHERE name = $1", [name])).rows[0];
    if (previous) {
      if (previous.checksum !== checksum) throw new Error(`Migration changed after application: ${name}`);
      continue;
    }
    await client.query(sql);
    await client.query("INSERT INTO journal_migrations VALUES ($1, $2)", [name, checksum]);
    console.log(`Applied ${name}`);
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("PostgreSQL migration failed", error.code ?? error.name);
  process.exitCode = 1;
} finally {
  await client.end();
}
