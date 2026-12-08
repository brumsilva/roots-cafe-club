import { NextResponse } from "next/server";
import { z } from "zod";
import { createCustomerSession } from "@/server/session";
import { verifyCustomer } from "@/server/loyalty";

export const runtime = "nodejs";
const schema = z.object({ email: z.email(), password: z.string().min(1) });
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Informe e-mail e senha válidos." }, { status: 400 });
  const customer = await verifyCustomer(parsed.data.email, parsed.data.password);
  if (!customer) return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
  await createCustomerSession(customer);
  return NextResponse.json({ ok: true });
}
