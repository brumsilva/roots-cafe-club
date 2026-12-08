import { NextResponse } from "next/server";
import { z } from "zod";
import { adjustBalance, getMemberById, REWARD_STAMPS } from "@/server/loyalty";
import { getSession } from "@/server/session";
import { syncWalletPasses } from "@/server/wallet";
import { sendStampAddedPush } from "@/server/push-notifications";

export const runtime = "nodejs";
const schema = z.object({ code: z.string().min(1).max(100), delta: z.number().int().min(-20).max(20).refine((n) => n !== 0), note: z.string().trim().min(3).max(200) });

export async function POST(request: Request) {
  const staff = await getSession();
  if (!staff) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Informe um ajuste e uma justificativa." }, { status: 400 });
  try {
    const result = await adjustBalance(parsed.data.code, staff.id, parsed.data.delta, parsed.data.note);
    const member = await getMemberById(result.memberId);
    if (member) await syncWalletPasses(member);
    if (member && parsed.data.delta > 0) {
      try { await sendStampAddedPush(member.id, parsed.data.delta, result.balance); }
      catch (error) { console.error("Customer push delivery failed", error); }
    }
    return NextResponse.json({ balance: result.balance, rewardStamps: REWARD_STAMPS });
  } catch (error) {
    if (error instanceof Error && error.message === "MEMBER_NOT_FOUND") return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
    if (error instanceof Error && error.message === "NEGATIVE_BALANCE") return NextResponse.json({ error: "O ajuste não pode deixar o saldo abaixo de zero." }, { status: 409 });
    return NextResponse.json({ error: "Não foi possível ajustar o saldo." }, { status: 500 });
  }
}
