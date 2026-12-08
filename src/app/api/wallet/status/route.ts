import { NextResponse } from "next/server";
import { walletAvailability } from "@/server/wallet";

export async function GET() {
  return NextResponse.json(walletAvailability());
}
