import { NextResponse } from "next/server";
import { z } from "zod";
import { getMemberById } from "@/server/loyalty";
import { makeGoogleSaveUrl } from "@/server/wallet";

export const runtime = "nodejs";
const schema = z.object({ id: z.string().uuid() });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Cartão inválido." }, { status: 400 });
  const member = await getMemberById(parsed.data.id);
  if (!member) return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
  try {
    return NextResponse.json({ url: await makeGoogleSaveUrl(member) });
  } catch (error) {
    console.error("Google Wallet pass creation failed", error);
    return NextResponse.json({ error: "Não foi possível criar o cartão Google Wallet. Confira as credenciais e a publicação do emissor." }, { status: 503 });
  }
}
