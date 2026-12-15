import { NextResponse } from "next/server";
import { getActivePromotions } from "@/server/loyalty";
import { getCustomerSession } from "@/server/session";

export const runtime = "nodejs";

export async function GET() {
  if (!await getCustomerSession()) return NextResponse.json({ error: "Signed out. Sign in again." }, { status: 401 });
  return NextResponse.json({ promotions: await getActivePromotions() });
}
