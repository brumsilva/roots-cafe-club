import { NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerProfile } from "@/server/loyalty";
import { getCustomerSession } from "@/server/session";
import { makeGoogleSaveUrl } from "@/server/wallet";

export const runtime = "nodejs";
const schema = z.object({ id: z.string().uuid() });

export async function POST(request: Request) {
  const session = await getCustomerSession();
  if (!session) return NextResponse.json({ error: "Entre na sua conta para adicionar o cartão." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Cartão inválido." }, { status: 400 });
  const member = (await getCustomerProfile(session.id))?.member;
  if (!member || member.id !== parsed.data.id) return NextResponse.json({ error: "Cartão não encontrado." }, { status: 404 });
  try {
    return NextResponse.json({ url: await makeGoogleSaveUrl(member) });
  } catch (error) {
    console.error("Google Wallet pass creation failed", error);
    return NextResponse.json({ error: "Não foi possível criar o cartão Google Wallet. Confira as credenciais e a publicação do emissor." }, { status: 503 });
  }
}
