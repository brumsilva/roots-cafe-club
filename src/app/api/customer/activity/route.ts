import { NextResponse } from "next/server";
import { pool } from "@/server/db";
import { getCustomerProfile } from "@/server/loyalty";
import { getCustomerSession } from "@/server/session";
export const runtime = "nodejs";
export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const profile = await getCustomerProfile(session.id);
  if (!profile) return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
  const result = await pool.query(`SELECT id, event_type, stamps_delta, note, created_at FROM loyalty_events WHERE member_id = $1 ORDER BY created_at DESC LIMIT 50`, [profile.member.id]);
  return NextResponse.json({ events: result.rows });
}
