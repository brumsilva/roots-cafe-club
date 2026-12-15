import { after, NextResponse } from "next/server";
import { z } from "zod";
import { adjustBalance, REWARD_STAMPS } from "@/server/loyalty";
import { getSession } from "@/server/session";
import { runStampEffects } from "@/server/stamp-effects";

export const runtime = "nodejs";
const schema = z.object({ code: z.string().min(1).max(100), delta: z.number().int().min(-20).max(20).refine((n) => n !== 0), note: z.string().trim().min(3).max(200) });

export async function POST(request: Request) {
  const staff = await getSession();
  if (!staff) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Informe um ajuste e uma justificativa." }, { status: 400 });
  const idempotencyKey = request.headers.get("idempotency-key") ?? undefined;
  if (idempotencyKey && idempotencyKey.length > 100) return NextResponse.json({ error: "Chave de operação inválida." }, { status: 400 });
  try {
    const result = await adjustBalance(parsed.data.code, staff.id, parsed.data.delta, parsed.data.note, idempotencyKey);
    after(() => runStampEffects(result.inserted && parsed.data.delta > 0 ? { memberId: result.memberId, stamps: parsed.data.delta, balance: result.balance } : undefined));
    return NextResponse.json({ balance: result.balance, rewardStamps: REWARD_STAMPS });
  } catch (error) {
    if (error instanceof Error && error.message === "IDEMPOTENCY_CONFLICT") return NextResponse.json({ error: "Esta operação já foi usada para outro registro. Busque o cartão novamente." }, { status: 409 });
    if (error instanceof Error && error.message === "MEMBER_NOT_FOUND") return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
    if (error instanceof Error && error.message === "NEGATIVE_BALANCE") return NextResponse.json({ error: "O ajuste não pode deixar o saldo abaixo de zero." }, { status: 409 });
    console.error("Balance adjustment failed", error);
    return NextResponse.json({ error: "Não foi possível ajustar o saldo." }, { status: 500 });
  }
}
