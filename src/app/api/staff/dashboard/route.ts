import { after, NextResponse } from "next/server";
import { getDashboardData } from "@/server/loyalty";
import { requireStaff } from "@/server/session";
import { runStampEffects } from "@/server/stamp-effects";

export const runtime = "nodejs";

export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  // Retries wallet updates that failed earlier, even when no new stamp is added.
  after(() => runStampEffects());
  return NextResponse.json(await getDashboardData());
}
