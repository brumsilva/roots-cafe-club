import { apnsConfigured, sendApns } from "@/server/apns";
import { pool } from "@/server/db";
import type { ProgramChange } from "@/server/loyalty";

/** The line under the title: a card that just filled up comes first, otherwise the cards that moved. */
export function stampPushBody(programs: ProgramChange[]) {
  const filled = programs.find((program) => program.added > 0 && Math.floor(program.previousBalance / program.stampsRequired) < program.ready);
  if (filled) return `Your ${filled.itemName} card is full: ${filled.reward}. Show your code at the counter.`;
  const moved = programs.filter((program) => program.added > 0).map((program) => `${program.name} ${program.progress} of ${program.stampsRequired}`);
  return `${moved.join(", ")}. Tap to see your card.`;
}

export async function sendStampAddedPush(memberId: string, stamps: number, programs: ProgramChange[]) {
  if (!apnsConfigured()) return;
  const devices = await pool.query<{ device_token: string }>(
    "SELECT device_token FROM customer_push_devices WHERE member_id = $1", [memberId],
  );
  if (!devices.rowCount) return;

  const host = process.env.APNS_ENVIRONMENT === "production" ? "https://api.push.apple.com" : "https://api.sandbox.push.apple.com";
  const gone = await sendApns(host, devices.rows.map((device) => device.device_token), {
    topic: process.env.IOS_BUNDLE_ID ?? "ie.roots.loyalty",
    type: "alert",
    priority: "10",
    payload: {
      aps: {
        alert: {
          title: stamps === 1 ? "New stamp!" : `${stamps} new stamps!`,
          body: stampPushBody(programs),
        },
        sound: "default",
        category: "ROOTS_STAMP_ADDED",
      },
      screen: "loyalty",
      celebrate: true,
    },
  });
  if (gone.length) await pool.query("DELETE FROM customer_push_devices WHERE member_id = $1 AND device_token = ANY($2)", [memberId, gone]);
}
