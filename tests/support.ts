import { randomBytes } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";

// Tests run in a throwaway database inside the local Supabase, never in the development data.
const ADMIN_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:55322/postgres";

async function asAdmin(sql: string) {
  const client = new Client({ connectionString: ADMIN_URL });
  try {
    await client.connect();
  } catch (cause) {
    throw new Error("The test database is not reachable. Run `npm run db:start` first.", { cause });
  }
  try { await client.query(sql); } finally { await client.end(); }
}

export async function createTestDatabase() {
  const name = `roots_test_${randomBytes(6).toString("hex")}`;
  await asAdmin(`CREATE DATABASE ${name}`);
  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  process.env.DATABASE_URL = url.toString();
  delete process.env.DATABASE_SSL;
  // Importing after DATABASE_URL is set makes the app's own pool use the test database.
  const { pool } = await import("@/server/db");
  const folder = path.join(process.cwd(), "supabase/migrations");
  for (const file of (await readdir(folder)).sort()) await pool.query(await readFile(path.join(folder, file), "utf8"));
  return {
    pool,
    async drop() {
      await pool.end();
      await asAdmin(`DROP DATABASE ${name} WITH (FORCE)`);
    },
  };
}
