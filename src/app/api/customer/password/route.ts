import { NextResponse } from "next/server";
import { z } from "zod";
import { changeCustomerPassword } from "@/server/loyalty";
import { limitLogin } from "@/server/rate-limit";
import { getCustomerSession } from "@/server/session";

export const runtime = "nodejs";

const schema = z.object({ current: z.string().min(1).max(128), next: z.string().min(8).max(128) });

export async function POST(request: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Signed out. Sign in again." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    return NextResponse.json({ error: field === "next" ? "Use at least 8 characters." : "Enter your current password.", field }, { status: 400 });
  }
  // Checking the current password is a login attempt, so it counts against the same limit.
  const limit = await limitLogin(request, "customer", session.email);
  if (limit.blocked) return limit.blocked;
  try {
    await changeCustomerPassword(session.id, parsed.data.current, parsed.data.next);
  } catch (error) {
    if (error instanceof Error && error.message === "WRONG_PASSWORD") return NextResponse.json({ error: "That password isn’t right.", field: "current" }, { status: 403 });
    if (error instanceof Error && error.message === "ACCOUNT_NOT_FOUND") return NextResponse.json({ error: "Signed out. Sign in again." }, { status: 401 });
    throw error;
  }
  await limit.succeeded();
  return NextResponse.json({ ok: true });
}
