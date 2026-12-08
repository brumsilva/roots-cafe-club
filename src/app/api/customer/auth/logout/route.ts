import { NextResponse } from "next/server";
import { pool } from "@/server/db";
import { ensureReady } from "@/server/loyalty";
import { clearCustomerSession, getCustomerSession } from "@/server/session";
export const runtime = "nodejs";
export async function POST() {
  const session = await getCustomerSession();
  if (session) {
    await ensureReady();
    await pool.query("DELETE FROM customer_push_devices d USING members m WHERE d.member_id = m.id AND m.account_id = $1", [session.id]);
  }
  await clearCustomerSession();
  return NextResponse.json({ ok: true });
}
