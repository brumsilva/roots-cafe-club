import { NextResponse } from "next/server";
import { z } from "zod";
import { getMemberById, REWARD_STAMPS, redeemReward } from "@/server/loyalty";
import { getSession } from "@/server/session";
import { syncWalletPasses } from "@/server/wallet";

export const runtime = "nodejs";
const schema = z.object({ code: z.string().min(1).max(100) });

export async function POST(request: Request) {
  const staff = await getSession();
  if (!staff) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "QR ou código inválido." }, { status: 400 });
  try {
    const result = await redeemReward(parsed.data.code, staff.id, request.headers.get("idempotency-key") ?? undefined);
    const member = await getMemberById(result.memberId);
    if (member) await syncWalletPasses(member);
    return NextResponse.json({ balance: result.balance, rewardStamps: REWARD_STAMPS, message: "Café grátis resgatado." });
  } catch (error) {
    if (error instanceof Error && error.message === "MEMBER_NOT_FOUND") return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
    if (error instanceof Error && error.message === "REWARD_NOT_AVAILABLE") return NextResponse.json({ error: "Ainda não há uma recompensa disponível." }, { status: 409 });
    console.error("Reward redemption failed", error);
    return NextResponse.json({ error: "Não foi possível resgatar a recompensa." }, { status: 500 });
  }
}
