import { NextResponse } from "next/server";
import { exportCustomerData } from "@/server/loyalty";
import { getCustomerSession } from "@/server/session";

export const runtime = "nodejs";

/** A copy of everything Roots keeps about the signed-in customer, as a file to download. */
export async function GET() {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Signed out. Sign in again." }, { status: 401 });
  const data = await exportCustomerData(session.id);
  if (!data) return NextResponse.json({ error: "This account has no card." }, { status: 404 });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="roots-my-data-${data.exportedAt.slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
