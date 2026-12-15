import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/server/db";
import { MANAGERS } from "@/server/loyalty";
import { requireStaff } from "@/server/session";

export const runtime = "nodejs";
const schema = z.object({ title: z.string().trim().min(2).max(80), message: z.string().trim().min(2).max(240), startsAt: z.iso.datetime().optional(), endsAt: z.iso.datetime().optional(), active: z.boolean().default(true) });

export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const result = await pool.query("SELECT id, title, message, starts_at, ends_at, active, created_at FROM promotions ORDER BY created_at DESC LIMIT 100");
  return NextResponse.json({ promotions: result.rows });
}

export async function POST(request: Request) {
  const { staff, denied } = await requireStaff(MANAGERS);
  if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the title, message and dates." }, { status: 400 });
  const { title, message, startsAt, endsAt, active } = parsed.data;
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) return NextResponse.json({ error: "The end has to come after the start." }, { status: 400 });
  const result = await pool.query(`INSERT INTO promotions (title, message, starts_at, ends_at, active, created_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, title, message, starts_at, ends_at, active, created_at`, [title, message, startsAt ?? null, endsAt ?? null, active, staff.id]);
  return NextResponse.json(result.rows[0], { status: 201 });
}
