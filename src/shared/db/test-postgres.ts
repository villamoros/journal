import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { Pool } from "pg";

export const hasTestPostgres = Boolean(process.env.TEST_DATABASE_URL);

export async function testPostgres() {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error("TEST_DATABASE_URL is required");
  const schema = `journal_test_${randomUUID().replaceAll("-", "")}`;
  const control = new Pool({ connectionString });
  let db: Pool | undefined;
  try {
    await control.query(`CREATE SCHEMA ${schema}`);
    db = new Pool({ connectionString, options: `-c search_path=${schema}` });
    const directory = new URL("../../../db/migrations/", import.meta.url);
    const migrations = (await readdir(directory)).filter((name) => /^\d+_.+\.sql$/.test(name)).sort();
    for (const migration of migrations) {
      await db.query(await readFile(new URL(migration, directory), "utf8"));
    }
    return { db, close: async () => {
      await db!.end();
      try { await control.query(`DROP SCHEMA ${schema} CASCADE`); } finally { await control.end(); }
    } };
  } catch (error) {
    await db?.end();
    try { await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); } finally { await control.end(); }
    throw error;
  }
}
