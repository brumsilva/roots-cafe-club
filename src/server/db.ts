import { Pool, type PoolClient } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString && process.env.NODE_ENV !== "production") console.warn("DATABASE_URL is unset; PostgreSQL will use local default connection settings.");
const configuredPoolMax = Number.parseInt(process.env.PG_POOL_MAX ?? "10", 10);
const poolMax = Number.isFinite(configuredPoolMax) ? Math.min(10, Math.max(1, configuredPoolMax)) : 10;

const globalForPg = globalThis as unknown as { pool?: Pool };
export const pool = globalForPg.pool ?? new Pool({
  ...(connectionString ? { connectionString } : {}),
  ...(process.env.DATABASE_SSL === "true" ? { ssl: true } : {}),
  max: poolMax,
});
if (process.env.NODE_ENV !== "production") globalForPg.pool = pool;

export async function withTransaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
