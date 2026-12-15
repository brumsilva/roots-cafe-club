import { after, NextResponse } from "next/server";
import { z } from "zod";
import { addPurchase, REWARD_STAMPS } from "@/server/loyalty";
import { getSession } from "@/server/session";
import { runStampEffects } from "@/server/stamp-effects";

export const runtime = "nodejs";
const schema = z.object({ code: z.string().min(1).max(100), quantity: z.number().int().min(1).max(20) });

export async function POST(request: Request) {
  const staff = await getSession();
  if (!staff) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Confira o QR e a quantidade." }, { status: 400 });
  const idempotencyKey = request.headers.get("idempotency-key") ?? undefined;
  if (idempotencyKey && idempotencyKey.length > 100) return NextResponse.json({ error: "Chave de operação inválida." }, { status: 400 });
  try {
    const result = await addPurchase(parsed.data.code, staff.id, parsed.data.quantity, idempotencyKey);
    after(() => runStampEffects(result.inserted ? { memberId: result.memberId, stamps: parsed.data.quantity, balance: result.balance } : undefined));
    return NextResponse.json({ balance: result.balance, rewardStamps: REWARD_STAMPS, awarded: parsed.data.quantity, rewardReady: result.balance >= REWARD_STAMPS, rewardUnlocked: result.previousBalance < REWARD_STAMPS && result.balance >= REWARD_STAMPS });
  } catch (error) {
    if (error instanceof Error && error.message === "IDEMPOTENCY_CONFLICT") return NextResponse.json({ error: "Esta operação já foi usada para outro registro. Busque o cartão novamente." }, { status: 409 });
    if (error instanceof Error && error.message === "MEMBER_NOT_FOUND") return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
    console.error("Stamp purchase failed", error);
    return NextResponse.json({ error: "Não foi possível registrar os cafés." }, { status: 500 });
  }
}
