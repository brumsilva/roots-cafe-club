export async function POST(request: Request) {
  const entries = await request.json().catch(() => null);
  if (!Array.isArray(entries)) return new Response(null, { status: 400 });
  console.info("Apple Wallet device log", entries.slice(0, 20));
  return new Response(null, { status: 200 });
}
