import { NextResponse } from "next/server";
import { getMemberByCode } from "@/server/loyalty";
import { requireStaff } from "@/server/session";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const code = new URL(request.url).searchParams.get("code")?.trim();
  if (!code || code.length > 100) return NextResponse.json({ error: "Invalid QR or code." }, { status: 400 });
  const member = await getMemberByCode(code);
  if (!member) return NextResponse.json({ error: "No card with that code. Check it and scan again." }, { status: 404 });
  // The counter greets the customer by first name and initial only; the email stays in the panel.
  return NextResponse.json({ ...member, email: undefined, last_name: undefined, last_initial: member.last_name ? `${member.last_name.slice(0, 1)}.` : null });
}
