import { NextResponse } from "next/server";
import { z } from "zod";
import { registerCustomer } from "@/server/loyalty";
import { genderSchema, phoneSchema } from "@/server/phone";
import { limitRegistration } from "@/server/rate-limit";
import { createCustomerSession } from "@/server/session";

export const runtime = "nodejs";
const schema = z.object({
  firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
  gender: genderSchema.optional(),
  email: z.email().max(254), phone: phoneSchema,
  password: z.string().min(8).max(128),
  // Both choices are optional and start off: the card works the same without them.
  locationOptIn: z.boolean().default(false), marketingOptIn: z.boolean().default(false),
  claimMemberCode: z.string().min(20).max(100).optional(),
});

const fieldErrors: Record<string, string> = {
  phone: "Check the mobile number. Irish numbers (08…) and international ones (+353…) work.",
  password: "Use at least 8 characters.",
  email: "Check the email address.",
};

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    return NextResponse.json({ error: fieldErrors[field] ?? "Add your first and last name.", field }, { status: 400 });
  }
  const blocked = await limitRegistration(request);
  if (blocked) return blocked;
  try {
    const customer = await registerCustomer(parsed.data);
    await createCustomerSession({ id: customer.customerId, email: parsed.data.email });
    return NextResponse.json({ ok: true, code: customer.code }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") return NextResponse.json({ error: "That email or mobile already has a card. Sign in instead.", field: "email" }, { status: 409 });
    if (error instanceof Error && error.message === "CARD_CLAIM_FAILED") return NextResponse.json({ error: "We couldn’t move your old card. Ask at the counter and we’ll sort it." }, { status: 409 });
    console.error("Customer registration failed", error);
    return NextResponse.json({ error: "Couldn’t create your account just now. Try again." }, { status: 500 });
  }
}
