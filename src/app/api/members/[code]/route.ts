import { NextResponse } from "next/server";
import { getMemberByCode, REWARD_STAMPS } from "@/server/loyalty";
import { getCustomerProfile } from "@/server/loyalty";
import { getCustomerSession, getSession } from "@/server/session";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [customerSession, staffSession] = await Promise.all([getCustomerSession(), getSession()]);
  if (!customerSession && !staffSession) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const member = await getMemberByCode(code);
  if (!member) return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
  if (customerSession) {
    const profile = await getCustomerProfile(customerSession.id);
    if (profile?.member.id !== member.id) return NextResponse.json({ error: "Este cartão não pertence a esta conta." }, { status: 403 });
  }
  return NextResponse.json({ ...member, rewardStamps: REWARD_STAMPS });
}
