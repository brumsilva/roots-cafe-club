import { after, NextResponse } from "next/server";
import { z } from "zod";
import { idempotencyKeyOf, loyaltyError } from "@/server/api-errors";
import { DEFAULT_PROGRAM, redeemReward } from "@/server/loyalty";
import { requireStaff } from "@/server/session";
import { runStampEffects } from "@/server/stamp-effects";

export const runtime = "nodejs";
const schema = z.object({ code: z.string().min(1).max(100), program: z.string().max(31).default(DEFAULT_PROGRAM) });

export async function POST(request: Request) {
  const { staff, denied } = await requireStaff();
  if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid QR or code." }, { status: 400 });
  const { key, invalid } = idempotencyKeyOf(request);
  if (invalid) return invalid;
  try {
    const result = await redeemReward(parsed.data.code, staff.id, key, parsed.data.program);
    after(() => runStampEffects());
    const program = result.programs.find((candidate) => candidate.id === parsed.data.program)!;
    return NextResponse.json({ programs: result.programs, program, balance: result.balance, rewardStamps: result.rewardStamps, message: `Redeemed: ${program.reward}.` });
  } catch (error) {
    return loyaltyError(error, "Couldn’t redeem the reward.");
  }
}
