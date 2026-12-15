import { NextResponse } from "next/server";
import { listCustomers, MANAGERS, type CustomerFilter } from "@/server/loyalty";
import { requireStaff } from "@/server/session";

export const runtime = "nodejs";
const filters: CustomerFilter[] = ["all", "regulars", "new", "close", "away"];

export async function GET(request: Request) {
  const { denied } = await requireStaff(MANAGERS);
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const filter = filters.find((candidate) => candidate === params.get("filter")) ?? "all";
  const query = (params.get("q") ?? "").slice(0, 100);
  return NextResponse.json({ customers: await listCustomers({ filter, query }) });
}
