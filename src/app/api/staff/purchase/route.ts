import { after, NextResponse } from "next/server";
import { z } from "zod";
import { idempotencyKeyOf, loyaltyError } from "@/server/api-errors";
import { addPurchase, DEFAULT_PROGRAM } from "@/server/loyalty";
import { requireStaff } from "@/server/session";
import { runStampEffects } from "@/server/stamp-effects";

export const runtime = "nodejs";
const quantity = z.number().int().min(0).max(20);
// `items` names each card; `quantity` alone is the older, coffee-only form the iOS app still sends.
const schema = z.object({
  code: z.string().min(1).max(100),
  items: z.record(z.string().regex(/^[a-z][a-z0-9_]{1,30}$/), quantity).optional(),
  quantity: quantity.optional(),
}).transform(({ code, items, quantity: coffees }) => ({ code, items: items ?? { [DEFAULT_PROGRAM]: coffees ?? 0 } }))
  .refine(({ items }) => { const total = Object.values(items).reduce((sum, n) => sum + n, 0); return total >= 1 && total <= 20; });

export async function POST(request: Request) {
  const { staff, denied } = await requireStaff();
  if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pick between 1 and 20 items." }, { status: 400 });
  const { key, invalid } = idempotencyKeyOf(request);
  if (invalid) return invalid;
  try {
    const result = await addPurchase(parsed.data.code, staff.id, parsed.data.items, key);
    const awarded = result.programs.reduce((sum, program) => sum + Math.max(0, program.added), 0);
    const coffee = result.programs.find((program) => program.id === DEFAULT_PROGRAM);
    after(() => runStampEffects(result.inserted ? { memberId: result.memberId, stamps: awarded, programs: result.programs } : undefined));
    return NextResponse.json({
      programs: result.programs,
      filled: result.programs.filter((program) => Math.floor(program.previousBalance / program.stampsRequired) < program.ready).map((program) => program.id),
      // The fields below keep older app builds working; they describe the coffee card.
      balance: result.balance, rewardStamps: result.rewardStamps, awarded,
      rewardReady: Boolean(coffee && coffee.ready > 0),
      rewardUnlocked: Boolean(coffee && Math.floor(coffee.previousBalance / coffee.stampsRequired) < coffee.ready),
    });
  } catch (error) {
    return loyaltyError(error, "Couldn’t add the stamps. Try again: it won’t count twice.");
  }
}
