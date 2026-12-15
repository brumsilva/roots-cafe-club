import { NextResponse } from "next/server";
import { z } from "zod";
import { limitRegistration } from "@/server/rate-limit";
import { createCustomerSession } from "@/server/session";
import { registerCustomer } from "@/server/loyalty";

export const runtime = "nodejs";
const schema = z.object({
  firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
  gender: z.enum(["female", "male", "non_binary", "prefer_not_to_say", "self_described"]).optional(),
  email: z.email().max(254), phone: z.string().trim().transform((value) => {
    const digits = value.replace(/\D/g, "");
    if (value.trim().startsWith("+")) return `+${digits}`;
    if (digits.startsWith("00")) return `+${digits.slice(2)}`;
    if (digits.startsWith("353")) return `+${digits}`;
    if (digits.startsWith("0")) return `+353${digits.slice(1)}`;
    return `+${digits}`;
  }).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, "phone")),
  password: z.string().min(8).max(128), locationOptIn: z.boolean().default(false),
  claimMemberCode: z.string().min(20).max(100).optional(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const error = field === "phone"
      ? "Informe um telefone válido. Números locais da Irlanda (08…) e internacionais (+353…) são aceitos."
      : field === "password"
        ? "A senha deve ter entre 8 e 128 caracteres."
        : field === "email"
          ? "Informe um e-mail válido."
          : "Preencha seu nome e sobrenome.";
    return NextResponse.json({ error }, { status: 400 });
  }
  const blocked = await limitRegistration(request);
  if (blocked) return blocked;
  try {
    const customer = await registerCustomer(parsed.data);
    await createCustomerSession({ id: customer.customerId, email: parsed.data.email });
    return NextResponse.json({ ok: true, code: customer.code }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") return NextResponse.json({ error: "Este e-mail ou telefone já está associado a uma conta." }, { status: 409 });
    if (error instanceof Error && error.message === "CARD_CLAIM_FAILED") return NextResponse.json({ error: "O cartão anterior não pode ser associado. Entre em contato com a equipe." }, { status: 409 });
    console.error("Customer registration failed", error);
    return NextResponse.json({ error: "Não foi possível criar a conta agora." }, { status: 500 });
  }
}
