import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/server/db";
import { getCustomerSession } from "@/server/session";

export const runtime = "nodejs";
const schema = z.object({ token: z.string().regex(/^[a-fA-F0-9]{64}$/) });

export async function POST(request: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Token de notificação inválido." }, { status: 400 });
  const member = await pool.query<{ id: string }>("SELECT id FROM members WHERE account_id = $1", [session.id]);
  if (!member.rowCount) return NextResponse.json({ error: "Conta sem cartão associado." }, { status: 404 });
  await pool.query(
    `INSERT INTO customer_push_devices (member_id, device_token) VALUES ($1, $2)
     ON CONFLICT (member_id, device_token) DO UPDATE SET created_at = now()`,
    [member.rows[0].id, parsed.data.token.toLowerCase()],
  );
  return NextResponse.json({ ok: true });
}
