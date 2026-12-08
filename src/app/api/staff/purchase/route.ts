import { NextResponse } from "next/server";
import { z } from "zod";
import { addPurchase, getMemberById, REWARD_STAMPS } from "@/server/loyalty";
import { getSession } from "@/server/session";
import { syncWalletPasses } from "@/server/wallet";
import { sendStampAddedPush } from "@/server/push-notifications";

export const runtime = "nodejs";
const schema = z.object({ code: z.string().min(1).max(100), quantity: z.number().int().min(1).max(20) });

export async function POST(request: Request) {
  const staff = await getSession();
  if (!staff) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Confira o QR e a quantidade." }, { status: 400 });
  try {
    const result = await addPurchase(parsed.data.code, staff.id, parsed.data.quantity, request.headers.get("idempotency-key") ?? undefined);
    const member = await getMemberById(result.memberId);
    if (member) await syncWalletPasses(member);
    if (member && result.inserted && parsed.data.quantity > 0) {
      try { await sendStampAddedPush(member.id, parsed.data.quantity, result.balance); }
      catch (error) { console.error("Customer push delivery failed", error); }
    }
    return NextResponse.json({ balance: result.balance, rewardStamps: REWARD_STAMPS, awarded: parsed.data.quantity, rewardReady: result.balance >= REWARD_STAMPS, rewardUnlocked: result.previousBalance < REWARD_STAMPS && result.balance >= REWARD_STAMPS });
  } catch (error) {
    if (error instanceof Error && error.message === "MEMBER_NOT_FOUND") return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
    console.error("Stamp purchase failed", error);
    return NextResponse.json({ error: "Não foi possível registrar os cafés." }, { status: 500 });
  }
}
