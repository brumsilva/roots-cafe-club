import { NextResponse } from "next/server";
import { z } from "zod";
import { limitLogin } from "@/server/rate-limit";
import { createCustomerSession } from "@/server/session";
import { verifyCustomer } from "@/server/loyalty";

export const runtime = "nodejs";
const schema = z.object({ email: z.email(), password: z.string().min(1) });
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  const limit = await limitLogin(request, "customer", parsed.data.email);
  if (limit.blocked) return limit.blocked;
  const customer = await verifyCustomer(parsed.data.email, parsed.data.password);
  if (!customer) return NextResponse.json({ error: "That email and password don’t match." }, { status: 401 });
  await limit.succeeded();
  await createCustomerSession(customer);
  return NextResponse.json({ ok: true });
}
