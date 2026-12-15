import { NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerProfile } from "@/server/loyalty";
import { getCustomerSession } from "@/server/session";
import { makeGoogleSaveUrl } from "@/server/wallet";

export const runtime = "nodejs";
const schema = z.object({ id: z.string().uuid() });

export async function POST(request: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Sign in to add your card." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid card." }, { status: 400 });
  const member = (await getCustomerProfile(session.id))?.member;
  if (!member || member.id !== parsed.data.id) return NextResponse.json({ error: "Card not found." }, { status: 404 });
  try {
    return NextResponse.json({ url: await makeGoogleSaveUrl(member) });
  } catch (error) {
    console.error("Google Wallet pass creation failed", error);
    return NextResponse.json({ error: "Wallet isn’t set up for this shop yet. This card and its QR already work at the counter." }, { status: 503 });
  }
}
