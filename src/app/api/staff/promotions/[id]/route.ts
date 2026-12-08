import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/server/db";
import { ensureReady } from "@/server/loyalty";
import { getSession } from "@/server/session";
export const runtime = "nodejs";
const schema = z.object({ active: z.boolean() });
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  await ensureReady();
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
  const result = await pool.query("UPDATE promotions SET active = $2 WHERE id = $1 RETURNING id, title, message, starts_at, ends_at, active, created_at", [id, parsed.data.active]);
  if (!result.rowCount) return NextResponse.json({ error: "Promoção não encontrada." }, { status: 404 });
  return NextResponse.json(result.rows[0]);
}
