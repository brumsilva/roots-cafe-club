import { NextResponse } from "next/server";
import { getCustomerProfile } from "@/server/loyalty";
import { getCustomerSession } from "@/server/session";
import { createOrUpdatePassEntryPass, makeApplePass, walletAvailability } from "@/server/wallet";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Sign in to add your card." }, { status: 401 });
  const member = (await getCustomerProfile(session.id))?.member;
  if (!member || member.id !== id) return NextResponse.json({ error: "Card not found." }, { status: 404 });
  try {
    if (walletAvailability().appleHosted) {
      const url = await createOrUpdatePassEntryPass(member);
      if (request.headers.get("accept")?.includes("application/json")) return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store" } });
      return NextResponse.redirect(url, 303);
    }
    const pass = await makeApplePass(member);
    return new Response(new Uint8Array(pass), { headers: { "Content-Type": "application/vnd.apple.pkpass", "Content-Disposition": `attachment; filename="${member.id}.pkpass"`, "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Apple Wallet pass creation failed", error);
    return NextResponse.json({ error: "Wallet isn’t set up for this shop yet. This card and its QR already work at the counter." }, { status: 503 });
  }
}
