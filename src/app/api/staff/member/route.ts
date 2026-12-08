import { NextResponse } from "next/server";
import { getMemberByCode, REWARD_STAMPS } from "@/server/loyalty";
import { getSession } from "@/server/session";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!await getSession()) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const code = new URL(request.url).searchParams.get("code")?.trim();
  if (!code || code.length > 100) return NextResponse.json({ error: "QR ou código inválido." }, { status: 400 });
  const member = await getMemberByCode(code);
  if (!member) return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
  return NextResponse.json({ ...member, rewardStamps: REWARD_STAMPS });
}
