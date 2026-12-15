import { NextResponse } from "next/server";
import { getCustomerDetail, MANAGERS } from "@/server/loyalty";
import { requireStaff } from "@/server/session";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff(MANAGERS);
  if (denied) return denied;
  const detail = await getCustomerDetail((await params).id);
  if (!detail) return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  return NextResponse.json(detail);
}
