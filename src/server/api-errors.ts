import { NextResponse } from "next/server";

const known: Record<string, { status: number; error: string }> = {
  IDEMPOTENCY_CONFLICT: { status: 409, error: "This operation was already used for something else. Find the card again." },
  MEMBER_NOT_FOUND: { status: 404, error: "No card with that code. Check it and scan again." },
  NEGATIVE_BALANCE: { status: 409, error: "A balance can’t go below zero." },
  REWARD_NOT_AVAILABLE: { status: 409, error: "This card has no reward ready yet." },
  UNKNOWN_PROGRAM: { status: 400, error: "That card type doesn’t exist." },
  NOTHING_TO_ADD: { status: 400, error: "Pick at least one item." },
};

/** Turns a loyalty error into its response, or logs it and answers with `fallback`. */
export function loyaltyError(error: unknown, fallback: string) {
  const match = error instanceof Error ? known[error.message] : undefined;
  if (match) return NextResponse.json({ error: match.error }, { status: match.status });
  console.error(fallback, error);
  return NextResponse.json({ error: fallback }, { status: 500 });
}

/** The client's retry key, or an error response when it is malformed. */
export function idempotencyKeyOf(request: Request): { key?: string; invalid?: NextResponse } {
  const key = request.headers.get("idempotency-key") ?? undefined;
  if (key && (key.length > 100 || !/^[\w.:-]+$/.test(key))) return { invalid: NextResponse.json({ error: "Invalid operation key." }, { status: 400 }) };
  return { key };
}
