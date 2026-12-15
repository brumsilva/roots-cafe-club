import { Pool, type PoolClient } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString && process.env.NODE_ENV !== "production") console.warn("DATABASE_URL is unset; set it to the local Supabase URL from .env.example.");
const configuredPoolMax = Number.parseInt(process.env.PG_POOL_MAX ?? "10", 10);
const poolMax = Number.isFinite(configuredPoolMax) ? Math.min(10, Math.max(1, configuredPoolMax)) : 10;
// Supabase signs its certificates with its own CA, so verification fails unless that CA is supplied.
const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");

const globalForPg = globalThis as unknown as { pool?: Pool };

function createPool() {
  const created = new Pool({
    ...(connectionString ? { connectionString } : {}),
    ...(process.env.DATABASE_SSL === "true" ? { ssl: ca ? { ca } : true } : {}),
    max: poolMax,
  });
  // Supabase can close idle connections; without a listener pg would crash the process.
  created.on("error", (error) => console.error("Idle database connection failed", error));
  return created;
}

export const pool = globalForPg.pool ?? createPool();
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
