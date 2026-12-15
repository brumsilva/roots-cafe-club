import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/server/db";
import { MANAGERS } from "@/server/loyalty";
import { requireStaff } from "@/server/session";

export const runtime = "nodejs";
const schema = z.object({ active: z.boolean() });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff(MANAGERS);
  if (denied) return denied;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Offer not found." }, { status: 404 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid state." }, { status: 400 });
  const result = await pool.query("UPDATE promotions SET active = $2 WHERE id = $1 RETURNING id, title, message, starts_at, ends_at, active, created_at", [id, parsed.data.active]);
  if (!result.rowCount) return NextResponse.json({ error: "Offer not found." }, { status: 404 });
  return NextResponse.json(result.rows[0]);
}
