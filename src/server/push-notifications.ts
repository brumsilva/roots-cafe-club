import { apnsConfigured, sendApns } from "@/server/apns";
import { pool } from "@/server/db";

export async function sendStampAddedPush(memberId: string, stamps: number, balance: number) {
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
          title: stamps === 1 ? "Novo selo Roots!" : `${stamps} novos selos Roots!`,
          body: `O seu cartão agora tem ${balance} selos. Toque para ver o progresso.`,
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
