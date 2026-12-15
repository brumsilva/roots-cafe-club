import { after, NextResponse } from "next/server";
import { getDashboardData } from "@/server/loyalty";
import { getSession } from "@/server/session";
import { runStampEffects } from "@/server/stamp-effects";

export const runtime = "nodejs";

export async function GET() {
  if (!await getSession()) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  // Retries wallet updates that failed earlier, even when no new stamp is added.
  after(() => runStampEffects());
  return NextResponse.json(await getDashboardData());
}
