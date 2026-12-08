import { applePassTypeMatches, sendApplePass } from "@/server/apple-web-service";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ passType: string; serial: string }> }) {
  const { passType, serial } = await params;
  if (!applePassTypeMatches(decodeURIComponent(passType))) return new Response("Not found", { status: 404 });
  return sendApplePass(request, decodeURIComponent(passType), serial);
}
