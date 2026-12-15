import { readFile } from "node:fs/promises";
import { connect, type ClientHttp2Session } from "node:http2";
import { importPKCS8, SignJWT } from "jose";

const TIMEOUT_MS = 10_000;
type Notification = { topic: string; type: "alert" | "background"; priority: "5" | "10"; payload: unknown };

const privateKeyFromEnv = () => process.env.APPLE_APNS_PRIVATE_KEY?.replace(/\\n/g, "\n");

export const apnsConfigured = () => Boolean((process.env.APPLE_APNS_KEY_PATH || process.env.APPLE_APNS_PRIVATE_KEY) && process.env.APPLE_APNS_KEY_ID && process.env.APPLE_TEAM_ID);

// Sends one notification to each token and returns the tokens Apple reports as gone.
export async function sendApns(host: string, tokens: string[], notification: Notification): Promise<string[]> {
  const key = await importPKCS8(privateKeyFromEnv() ?? await readFile(process.env.APPLE_APNS_KEY_PATH!, "utf8"), "ES256");
  const bearer = await new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: process.env.APPLE_APNS_KEY_ID! })
    .setIssuer(process.env.APPLE_TEAM_ID!).setIssuedAt().sign(key);
  const session = connect(host);
  try {
    await new Promise<void>((resolve, reject) => {
      session.once("connect", () => resolve());
      session.on("error", reject);
      session.setTimeout(TIMEOUT_MS, () => session.destroy(new Error("APNs timed out")));
    });
    const results = await Promise.allSettled(tokens.map((token) => send(session, bearer, token, notification)));
    const failed = results.find((result) => result.status === "rejected");
    if (failed) throw failed.reason;
    return tokens.filter((_, index) => (results[index] as PromiseFulfilledResult<number>).value === 410);
  } finally {
    session.close();
  }
}

function send(session: ClientHttp2Session, bearer: string, token: string, { topic, type, priority, payload }: Notification) {
  return new Promise<number>((resolve, reject) => {
    const request = session.request({
      ":method": "POST",
      ":path": `/3/device/${token}`,
      authorization: `bearer ${bearer}`,
      "apns-topic": topic,
      "apns-push-type": type,
      "apns-priority": priority,
      "content-type": "application/json",
    });
    let status = 0;
    request.on("response", (headers) => { status = Number(headers[":status"] ?? 0); });
    request.on("data", () => undefined);
    request.on("end", () => (status >= 200 && status < 300) || status === 410 ? resolve(status) : reject(new Error(`APNs returned ${status}`)));
    request.on("error", reject);
    request.setTimeout(TIMEOUT_MS, () => request.destroy(new Error("APNs timed out")));
    request.end(JSON.stringify(payload));
  });
}
