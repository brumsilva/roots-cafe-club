import { NextResponse } from "next/server";
import { getCustomerProfile, getMemberByCode } from "@/server/loyalty";
import { getCustomerSession, getSession } from "@/server/session";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [customerSession, staffSession] = await Promise.all([getCustomerSession(), getSession()]);
  if (!customerSession && !staffSession) return NextResponse.json({ error: "Signed out. Sign in again." }, { status: 401 });
  const member = await getMemberByCode(code);
  if (!member) return NextResponse.json({ error: "Card not found." }, { status: 404 });
  if (customerSession) {
    const profile = await getCustomerProfile(customerSession.id);
    if (profile?.member.id !== member.id) return NextResponse.json({ error: "This card belongs to another account." }, { status: 403 });
  }
  // The customer already knows their email; the card answer leaves it out for staff screens too.
  return NextResponse.json({ ...member, email: undefined });
}
