import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { pool } from "@/server/db";

type Limit = { key: string; max: number };
const LOGIN_WINDOW_SECONDS = 15 * 60;
const REGISTER_WINDOW_SECONDS = 60 * 60;

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

// The header can be forged, so the per-account limit never depends on it alone.
function clientAddress(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}

// Counts the attempt before the password is checked, so parallel guesses cannot slip through.
// Returns the seconds to wait, or null when the attempt is allowed.
export async function registerAttempt(limits: Limit[], windowSeconds: number): Promise<number | null> {
  let retryAfter: number | null = null;
  for (const { key, max } of limits) {
    const result = await pool.query<{ attempts: number; retry_after: number }>(
      `INSERT INTO login_attempts AS a (key, attempts) VALUES ($1, 1)
       ON CONFLICT (key) DO UPDATE SET
         attempts = CASE WHEN a.window_started_at <= now() - make_interval(secs => $2) THEN 1 ELSE a.attempts + 1 END,
         window_started_at = CASE WHEN a.window_started_at <= now() - make_interval(secs => $2) THEN now() ELSE a.window_started_at END
       RETURNING attempts, CEIL(EXTRACT(EPOCH FROM window_started_at + make_interval(secs => $2) - now()))::int AS retry_after`,
      [hashKey(key), windowSeconds],
    );
    const row = result.rows[0];
    if (row.attempts > max) retryAfter = Math.max(retryAfter ?? 1, row.retry_after);
  }
  await pool.query("DELETE FROM login_attempts WHERE window_started_at < now() - interval '1 day'");
  return retryAfter;
}

export async function clearAttempts(keys: string[]) {
  await pool.query("DELETE FROM login_attempts WHERE key = ANY($1)", [keys.map(hashKey)]);
}

export async function limitLogin(request: Request, role: "staff" | "customer", email: string) {
  const address = clientAddress(request);
  const account = `login:${role}:${email.trim().toLowerCase()}`;
  // Customers share the café's Wi-Fi address, so the address limit is deliberately loose.
  const retryAfter = await registerAttempt([
    { key: `${account}:${address}`, max: 10 },
    { key: account, max: 50 },
    { key: `login:address:${address}`, max: 100 },
  ], LOGIN_WINDOW_SECONDS);
  return {
    blocked: retryAfter === null ? null : tooManyAttempts(retryAfter),
    succeeded: () => clearAttempts([`${account}:${address}`, account]),
  };
}

export async function limitRegistration(request: Request) {
  const retryAfter = await registerAttempt([{ key: `register:address:${clientAddress(request)}`, max: 30 }], REGISTER_WINDOW_SECONDS);
  return retryAfter === null ? null : tooManyAttempts(retryAfter);
}

function tooManyAttempts(retryAfter: number) {
  const minutes = Math.ceil(retryAfter / 60);
  return NextResponse.json(
    { error: `Muitas tentativas. Tente novamente em ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.` },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}
