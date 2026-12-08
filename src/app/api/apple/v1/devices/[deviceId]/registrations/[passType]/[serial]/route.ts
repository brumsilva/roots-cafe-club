import { pool } from "@/server/db";
import { applePassTypeMatches, authorizeApplePass, registerAppleDevice } from "@/server/apple-web-service";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ deviceId: string; passType: string; serial: string }> };

export async function POST(request: Request, { params }: Ctx) {
  const { deviceId, passType, serial } = await params;
  const result = await registerAppleDevice(deviceId, decodeURIComponent(passType), serial, request);
  return new Response(null, { status: result.status });
}

export async function DELETE(request: Request, { params }: Ctx) {
  const { deviceId, passType, serial } = await params;
  const decodedPassType = decodeURIComponent(passType);
  if (!applePassTypeMatches(decodedPassType) || !await authorizeApplePass(request, serial)) return new Response(null, { status: 401 });
  await pool.query("DELETE FROM apple_wallet_devices WHERE device_library_identifier = $1 AND pass_serial = $2", [deviceId, serial]);
  return new Response(null, { status: 200 });
}
