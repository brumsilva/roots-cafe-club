import { NextResponse } from "next/server";
import { pool } from "@/server/db";
import { applePassTypeMatches, currentUpdatedPasses } from "@/server/apple-web-service";
import { ensureReady } from "@/server/loyalty";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ deviceId: string; passType: string }> }) {
  await ensureReady();
  const { deviceId, passType } = await params;
  const decodedPassType = decodeURIComponent(passType);
  if (!applePassTypeMatches(decodedPassType)) return NextResponse.json({ error: "Pass type not found." }, { status: 404 });
  const registered = await pool.query<{ pass_serial: string }>("SELECT pass_serial FROM apple_wallet_devices WHERE device_library_identifier = $1 AND pass_type_identifier = $2", [deviceId, decodedPassType]);
  const since = new URL(request.url).searchParams.get("passesUpdatedSince") ?? undefined;
  const updated = await currentUpdatedPasses(since);
  const serialNumbers = updated.map((row) => row.member_id).filter((serial) => registered.rows.some((row) => row.pass_serial === serial));
  return NextResponse.json({ serialNumbers, lastUpdated: new Date().toISOString() });
}
