import { NextResponse } from "next/server";
import { getDashboardData } from "@/server/loyalty";
import { getSession } from "@/server/session";

export const runtime = "nodejs";

export async function GET() {
  if (!await getSession()) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  return NextResponse.json(await getDashboardData());
}
