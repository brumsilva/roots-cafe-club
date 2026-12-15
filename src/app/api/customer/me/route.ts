import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteCustomer, getCustomerProfile, updateCustomer } from "@/server/loyalty";
import { genderSchema, phoneSchema } from "@/server/phone";
import { limitLogin } from "@/server/rate-limit";
import { clearCustomerSession, getCustomerSession } from "@/server/session";

export const runtime = "nodejs";
const signedOut = () => NextResponse.json({ error: "Signed out. Sign in again." }, { status: 401 });

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return signedOut();
  const profile = await getCustomerProfile(session.id);
  if (!profile) return NextResponse.json({ error: "This account has no card." }, { status: 404 });
  return NextResponse.json(profile);
}

// The email can't change here: a new address must be confirmed first, which needs the email service.
const updateSchema = z.object({
  firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
  gender: genderSchema.nullable().default(null), phone: phoneSchema,
  marketingOptIn: z.boolean(), locationOptIn: z.boolean(),
});

export async function PATCH(request: Request) {
  const session = await getCustomerSession();
  if (!session) return signedOut();
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    return NextResponse.json({ error: field === "phone" ? "Check the mobile number." : "Add your first and last name.", field }, { status: 400 });
  }
  try {
    await updateCustomer(session.id, parsed.data);
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") return NextResponse.json({ error: "That mobile already has a card.", field: "phone" }, { status: 409 });
    throw error;
  }
  return NextResponse.json(await getCustomerProfile(session.id));
}

const deleteSchema = z.object({ password: z.string().min(1).max(128), confirm: z.literal(true) });

export async function DELETE(request: Request) {
  const session = await getCustomerSession();
  if (!session) return signedOut();
  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Tick the box and enter your password." }, { status: 400 });
  // The password check is a login in all but name, so it shares the login limit.
  const limit = await limitLogin(request, "customer", session.email);
  if (limit.blocked) return limit.blocked;
  try {
    await deleteCustomer(session.id, parsed.data.password);
  } catch (error) {
    if (error instanceof Error && error.message === "WRONG_PASSWORD") return NextResponse.json({ error: "That password isn’t right.", field: "password" }, { status: 403 });
    if (error instanceof Error && error.message === "ACCOUNT_NOT_FOUND") return signedOut();
    throw error;
  }
  await limit.succeeded();
  await clearCustomerSession();
  return NextResponse.json({ ok: true });
}
