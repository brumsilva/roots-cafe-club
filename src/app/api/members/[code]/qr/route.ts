import QRCode from "qrcode";
import { getMemberByCode } from "@/server/loyalty";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!await getMemberByCode(code)) return new Response("Not found", { status: 404 });
  const png = await QRCode.toBuffer(code, { type: "png", width: 460, margin: 1, color: { dark: "#54285f", light: "#fffdfb" }, errorCorrectionLevel: "M" });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
}
