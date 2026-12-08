import { NextResponse } from "next/server";
import { getMemberById } from "@/server/loyalty";
import { createOrGetHostedApplePass, makeApplePass, walletAvailability } from "@/server/wallet";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const member = await getMemberById(id);
  if (!member) return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
  try {
    if (walletAvailability().appleHosted) {
      const url = await createOrGetHostedApplePass(member);
      if (request.headers.get("accept")?.includes("application/json")) return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store" } });
      return NextResponse.redirect(url, 303);
    }
    const pass = await makeApplePass(member);
    return new Response(new Uint8Array(pass), { headers: { "Content-Type": "application/vnd.apple.pkpass", "Content-Disposition": `attachment; filename="${member.id}.pkpass"`, "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Apple Wallet pass creation failed", error);
    return NextResponse.json({ error: "Apple Wallet ainda não está configurada para esta cafeteria." }, { status: 503 });
  }
}
