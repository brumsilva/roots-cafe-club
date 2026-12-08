import { NextResponse } from "next/server";
import { getCustomerProfile, REWARD_STAMPS } from "@/server/loyalty";
import { getCustomerSession } from "@/server/session";
export const runtime = "nodejs";
export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const profile = await getCustomerProfile(session.id);
  if (!profile) return NextResponse.json({ error: "Conta sem cartão associado." }, { status: 404 });
  return NextResponse.json({ ...profile, member: { ...profile.member, rewardStamps: REWARD_STAMPS } });
}
