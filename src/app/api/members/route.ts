import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Crie uma conta de cliente para emitir o cartão." }, { status: 410 });
}
