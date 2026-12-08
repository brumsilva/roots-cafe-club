import { timingSafeEqual } from "node:crypto";
import { pool } from "@/server/db";
import { getMemberById } from "@/server/loyalty";
import { makeApplePass } from "@/server/wallet";

export function applePassTypeMatches(passTypeIdentifier: string) {
  return Boolean(process.env.APPLE_PASS_TYPE_ID) && passTypeIdentifier === process.env.APPLE_PASS_TYPE_ID;
}

export async function authorizeApplePass(request: Request, serial: string) {
  const member = await getMemberById(serial);
  const supplied = request.headers.get("authorization")?.replace(/^ApplePass\s+/i, "");
  if (!member || !supplied) return null;
  const expectedBuffer = Buffer.from(member.member_code);
  const suppliedBuffer = Buffer.from(supplied);
  if (expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) return null;
  return member;
}

export async function currentUpdatedPasses(since?: string) {
  const result = await pool.query<{ member_id: string; changed_at: Date }>(
    `SELECT member_id, MAX(created_at) AS changed_at FROM loyalty_events
     GROUP BY member_id HAVING MAX(created_at) > COALESCE($1::timestamptz, '-infinity'::timestamptz)
     ORDER BY MAX(created_at)`, [since ?? null],
  );
  return result.rows;
}

export async function registerAppleDevice(deviceId: string, passType: string, serial: string, request: Request) {
  const member = await authorizeApplePass(request, serial);
  if (!member || !applePassTypeMatches(passType)) return { status: 401 as const };
  const body = await request.json().catch(() => null) as { pushToken?: string } | null;
  if (!body?.pushToken || body.pushToken.length > 256) return { status: 400 as const };
  const inserted = await pool.query(
    `INSERT INTO apple_wallet_devices (device_library_identifier, push_token, pass_serial, pass_type_identifier)
     VALUES ($1, $2, $3, $4) ON CONFLICT (device_library_identifier, pass_serial) DO NOTHING RETURNING 1`,
    [deviceId, body.pushToken, serial, passType],
  );
  if (!inserted.rowCount) {
    await pool.query("UPDATE apple_wallet_devices SET push_token = $3, pass_type_identifier = $4 WHERE device_library_identifier = $1 AND pass_serial = $2", [deviceId, serial, body.pushToken, passType]);
  }
  return { status: inserted.rowCount ? 201 as const : 200 as const };
}

export async function sendApplePass(request: Request, passType: string, serial: string) {
  if (!applePassTypeMatches(passType)) return new Response("Not found", { status: 404 });
  const member = await authorizeApplePass(request, serial);
  if (!member) return new Response("Unauthorized", { status: 401 });
  const pass = await makeApplePass(member);
  return new Response(new Uint8Array(pass), { headers: { "Content-Type": "application/vnd.apple.pkpass", "Last-Modified": new Date(member.created_at).toUTCString(), "Cache-Control": "no-store" } });
}
