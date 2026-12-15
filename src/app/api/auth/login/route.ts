import { NextResponse } from "next/server";
import { z } from "zod";
import { limitLogin } from "@/server/rate-limit";
import { createSession } from "@/server/session";
import { verifyStaff } from "@/server/loyalty";

export const runtime = "nodejs";
const schema = z.object({ email: z.string().email(), password: z.string().min(1) });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  const limit = await limitLogin(request, "staff", parsed.data.email);
  if (limit.blocked) return limit.blocked;
  const staff = await verifyStaff(parsed.data.email, parsed.data.password);
  if (!staff) return NextResponse.json({ error: "That email and password don’t match." }, { status: 401 });
  await limit.succeeded();
  await createSession(staff);
  return NextResponse.json({ ok: true });
}
