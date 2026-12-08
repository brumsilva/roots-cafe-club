import { connect } from "node:http2";
import { readFile } from "node:fs/promises";
import { importPKCS8, SignJWT } from "jose";
import { pool } from "@/server/db";

type PushDevice = { device_token: string };

export async function sendStampAddedPush(memberId: string, stamps: number, balance: number) {
  const keyPath = process.env.APPLE_APNS_KEY_PATH;
  const privateKeyPem = process.env.APPLE_APNS_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const keyId = process.env.APPLE_APNS_KEY_ID;
  const teamId = process.env.APPLE_TEAM_ID;
  if ((!keyPath && !privateKeyPem) || !keyId || !teamId) return;

  const devices = await pool.query<PushDevice>(
    "SELECT device_token FROM customer_push_devices WHERE member_id = $1", [memberId],
  );
  if (!devices.rowCount) return;

  const privateKey = await importPKCS8(privateKeyPem ?? await readFile(keyPath!, "utf8"), "ES256");
  const bearer = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: keyId })
    .setIssuer(teamId)
    .setIssuedAt()
    .sign(privateKey);
  const useProduction = process.env.APNS_ENVIRONMENT === "production";
  const host = useProduction ? "https://api.push.apple.com" : "https://api.sandbox.push.apple.com";
  const session = connect(host);

  try {
    await new Promise<void>((resolve, reject) => {
      session.once("connect", resolve);
      session.once("error", reject);
    });
    await Promise.all(devices.rows.map((device) => sendToDevice(session, bearer, device.device_token, memberId, stamps, balance)));
  } finally {
    session.close();
  }
}

function sendToDevice(session: ReturnType<typeof connect>, bearer: string, token: string, memberId: string, stamps: number, balance: number) {
  return new Promise<void>((resolve, reject) => {
    const request = session.request({
      ":method": "POST",
      ":path": `/3/device/${token}`,
      authorization: `bearer ${bearer}`,
      "apns-topic": process.env.IOS_BUNDLE_ID ?? "ie.roots.loyalty",
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    });
    let status = 0;
    request.on("response", (headers) => { status = Number(headers[":status"] ?? 0); });
    request.on("data", () => undefined);
    request.on("end", async () => {
      if (status >= 200 && status < 300) return resolve();
      if (status === 410) await pool.query("DELETE FROM customer_push_devices WHERE member_id = $1 AND device_token = $2", [memberId, token]);
      reject(new Error(`APNs returned ${status}`));
    });
    request.on("error", reject);
    request.end(JSON.stringify({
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
    }));
  });
}
