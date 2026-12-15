import { after, NextResponse } from "next/server";
import { z } from "zod";
import { idempotencyKeyOf, loyaltyError } from "@/server/api-errors";
import { adjustBalance, DEFAULT_PROGRAM, MANAGERS } from "@/server/loyalty";
import { requireStaff } from "@/server/session";
import { runStampEffects } from "@/server/stamp-effects";

export const runtime = "nodejs";
const schema = z.object({
  code: z.string().min(1).max(100), program: z.string().max(31).default(DEFAULT_PROGRAM),
  delta: z.number().int().min(-20).max(20).refine((n) => n !== 0), note: z.string().trim().min(3).max(200),
});

export async function POST(request: Request) {
  // Baristas add and redeem stamps; only a manager or the owner changes a balance by hand.
  const { staff, denied } = await requireStaff(MANAGERS);
  if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Give a change and a reason." }, { status: 400 });
  const { key, invalid } = idempotencyKeyOf(request);
  if (invalid) return invalid;
  try {
    const result = await adjustBalance(parsed.data.code, staff.id, parsed.data.delta, parsed.data.note, key, parsed.data.program);
    after(() => runStampEffects(result.inserted && parsed.data.delta > 0 ? { memberId: result.memberId, stamps: parsed.data.delta, programs: result.programs } : undefined));
    return NextResponse.json({ programs: result.programs, balance: result.balance, rewardStamps: result.rewardStamps });
  } catch (error) {
    return loyaltyError(error, "Couldn’t fix the balance.");
  }
}
