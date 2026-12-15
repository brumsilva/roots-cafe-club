import { readFile } from "node:fs/promises";
import path from "node:path";
import { google } from "googleapis";
import { SignJWT, importPKCS8 } from "jose";
import { PKPass } from "passkit-generator";
import { apnsConfigured, sendApns } from "@/server/apns";
import { pool } from "@/server/db";
import type { Member } from "@/server/loyalty";
import { CAFE_NAME, type ProgramBalance } from "@/server/loyalty";

const coffeeOf = (member: Member) => member.programs.find((program) => program.id === "coffee") ?? member.programs[0];
const cardLine = (program: ProgramBalance) => program.ready > 0 ? `${program.ready} ready` : `${program.progress} of ${program.stampsRequired}`;
/** A short status for the pass message: the first reward that is ready, or how far the coffee card is. */
function walletMessage(member: Member) {
  const ready = member.programs.find((program) => program.ready > 0);
  if (ready) return `${CAFE_NAME}: ${ready.reward}. Show your code at the counter.`;
  const coffee = coffeeOf(member);
  return coffee ? `${CAFE_NAME}: ${coffee.stampsRequired - coffee.progress} ${coffee.itemName === "coffee" ? "coffees" : coffee.itemName} to your free one.` : CAFE_NAME;
}

const appleConfigured = () => Boolean(process.env.APPLE_PASS_TYPE_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_ORGANIZATION_NAME && process.env.APPLE_SIGNER_CERT_PATH && process.env.APPLE_SIGNER_KEY_PATH && process.env.APPLE_WWDR_CERT_PATH && process.env.APPLE_WEB_SERVICE_URL && apnsConfigured());
const passEntryTemplateId = () => process.env.PASSENTRY_TEMPLATE_ID ?? process.env.PASSENTRY_APPLE_TEMPLATE_ID;
const passEntryConfigured = () => Boolean(process.env.PASSENTRY_API_KEY && passEntryTemplateId());
const googleConfigured = () => Boolean(process.env.GOOGLE_WALLET_ISSUER_ID && process.env.GOOGLE_WALLET_CLIENT_EMAIL && process.env.GOOGLE_WALLET_PRIVATE_KEY && process.env.GOOGLE_WALLET_LOGO_URL);

export function walletAvailability() {
  const hostedApple = passEntryConfigured() && !appleConfigured();
  return { apple: appleConfigured() || hostedApple, appleHosted: hostedApple, google: googleConfigured() || passEntryConfigured() };
}

type PassEntryPass = { data?: { id?: string; attributes?: { id?: string; downloadUrl?: string; status?: string } } };

function passEntryFields(member: Member) {
  const stampField = process.env.PASSENTRY_FIELD_STAMPS ?? "stamp_field";
  return {
    barcode: { enabled: true, type: "qr", source: "custom", value: member.member_code, displayText: true },
    [stampField]: { value: String(Math.min(member.balance, member.rewardStamps)) },
  };
}

async function passEntryRequest(pathname: string, init: RequestInit = {}) {
  const response = await fetch(`https://api.passentry.com/api/v1${pathname}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.PASSENTRY_API_KEY!}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => ({})) as PassEntryPass & { errors?: string[] };
  if (!response.ok) {
    const error = new Error(`PassEntry returned ${response.status}: ${body.errors?.join(", ") ?? "request failed"}`);
    Object.assign(error, { status: response.status });
    throw error;
  }
  return body;
}

function passEntryDownloadURL(pass: PassEntryPass) {
  const url = pass.data?.attributes?.downloadUrl;
  if (!url) throw new Error("PassEntry did not return an installation URL");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") throw new Error("PassEntry returned an unexpected installation URL");
  return parsed.toString();
}

export async function createOrUpdatePassEntryPass(member: Member) {
  if (!passEntryConfigured()) throw new Error("PASSENTRY_NOT_CONFIGURED");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`wallet-pass:${member.id}`]);
    const stored = await client.query<{ wallet_apple_serial: string | null }>("SELECT wallet_apple_serial FROM members WHERE id = $1", [member.id]);
    if (!stored.rowCount) throw new Error("MEMBER_NOT_FOUND");

    const passId = stored.rows[0].wallet_apple_serial;
    let pass: PassEntryPass;
    if (passId) {
      try {
        const existing = await passEntryRequest(`/passes/${encodeURIComponent(passId)}`);
        const updated = await passEntryRequest(`/passes/${encodeURIComponent(passId)}`, {
          method: "PATCH",
          body: JSON.stringify({
            pass: passEntryFields(member),
            message: walletMessage(member),
          }),
        });
        pass = { ...existing, ...updated, data: { ...existing.data, ...updated.data, attributes: { ...existing.data?.attributes, ...updated.data?.attributes } } };
      } catch (error) {
        if ((error as { status?: number }).status !== 404) throw error;
        pass = await issuePassEntryPass(member);
      }
    } else {
      pass = await issuePassEntryPass(member);
    }
    const id = pass.data?.id ?? pass.data?.attributes?.id;
    if (!id) throw new Error("PassEntry did not return a pass identifier");
    await client.query("UPDATE members SET wallet_apple_serial = $1 WHERE id = $2", [id, member.id]);
    await client.query("COMMIT");
    return passEntryDownloadURL(pass);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function issuePassEntryPass(member: Member) {
  const query = new URLSearchParams({
    passTemplate: passEntryTemplateId()!,
    extId: member.id,
    includeLocations: "true",
  });
  const lat = Number(process.env.CAFE_LATITUDE);
  const lon = Number(process.env.CAFE_LONGITUDE);
  const locations = member.location_opt_in && Number.isFinite(lat) && Number.isFinite(lon) && process.env.CAFE_LATITUDE && process.env.CAFE_LONGITUDE
    ? [{ name: CAFE_NAME, latitude: lat, longitude: lon, radius: 100, message: "Roots is around the corner. Your card is ready." }]
    : undefined;
  return passEntryRequest(`/passes?${query}`, {
    method: "POST",
    body: JSON.stringify({ pass: passEntryFields(member), ...(locations ? { locations } : {}) }),
  });
}

function locationPayload(optIn: boolean) {
  if (!optIn) return undefined;
  const lat = Number(process.env.CAFE_LATITUDE);
  const lon = Number(process.env.CAFE_LONGITUDE);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !process.env.CAFE_LATITUDE || !process.env.CAFE_LONGITUDE) return undefined;
  return [{ latitude: lat, longitude: lon, relevantText: "Roots is around the corner. Your card is ready." }];
}

/** Google Wallet shows two balances; the third card goes into a text row. */
function googlePoints(member: Member) {
  const [first, second, ...rest] = member.programs;
  const points = (program: ProgramBalance) => ({ label: program.name, balance: { string: cardLine(program) } });
  return {
    ...(first ? { loyaltyPoints: points(first) } : {}),
    ...(second ? { secondaryLoyaltyPoints: points(second) } : {}),
    textModulesData: rest.map((program) => ({ id: program.id, header: program.name, body: cardLine(program) })),
  };
}

function googleLocations(optIn: boolean) {
  if (!optIn) return undefined;
  const lat = Number(process.env.CAFE_LATITUDE);
  const lon = Number(process.env.CAFE_LONGITUDE);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !process.env.CAFE_LATITUDE || !process.env.CAFE_LONGITUDE) return undefined;
  return [{ latitude: lat, longitude: lon }];
}

export async function makeApplePass(member: Member) {
  if (!appleConfigured()) throw new Error("APPLE_WALLET_NOT_CONFIGURED");
  const pass = await PKPass.from({
    model: path.join(process.cwd(), "src/wallet/apple-pass"),
    certificates: {
      wwdr: await readFile(process.env.APPLE_WWDR_CERT_PATH!),
      signerCert: await readFile(process.env.APPLE_SIGNER_CERT_PATH!),
      signerKey: await readFile(process.env.APPLE_SIGNER_KEY_PATH!),
      signerKeyPassphrase: process.env.APPLE_SIGNER_KEY_PASSPHRASE,
    },
  }, {
    passTypeIdentifier: process.env.APPLE_PASS_TYPE_ID!,
    teamIdentifier: process.env.APPLE_TEAM_ID!,
    organizationName: process.env.APPLE_ORGANIZATION_NAME!,
    description: "Roots club card",
    serialNumber: member.id,
    authenticationToken: member.member_code,
    webServiceURL: process.env.APPLE_WEB_SERVICE_URL!,
    // Bramble: berry ground, cream text, peach labels.
    backgroundColor: "rgb(101, 56, 112)",
    foregroundColor: "rgb(252, 244, 226)",
    labelColor: "rgb(244, 193, 157)",
    logoText: CAFE_NAME,
  });
  const locations = locationPayload(member.location_opt_in);
  if (locations) pass.setLocations(...locations);
  const [first, ...others] = member.programs;
  if (first) pass.primaryFields.push({ key: first.id, label: first.name.toUpperCase(), value: cardLine(first) });
  for (const program of others) pass.secondaryFields.push({ key: program.id, label: program.name.toUpperCase(), value: cardLine(program) });
  pass.backFields.push({ key: "terms", label: "How it works", value: member.programs.map((program) => `${program.stampsRequired} ${program.name.toLowerCase()}: ${program.reward}.`).join("\n") + "\nOne stamp per eligible item. Pay first, then show this code. Stamps don’t expire." });
  pass.setBarcodes({ message: member.member_code, format: "PKBarcodeFormatQR", messageEncoding: "iso-8859-1" });
  return pass.getAsBuffer();
}

function googleAuth() {
  const privateKey = process.env.GOOGLE_WALLET_PRIVATE_KEY!.replace(/\\n/g, "\n");
  return new google.auth.JWT({ email: process.env.GOOGLE_WALLET_CLIENT_EMAIL!, key: privateKey, scopes: ["https://www.googleapis.com/auth/wallet_object.issuer"] });
}

function googleIds(member: Member) {
  const issuer = process.env.GOOGLE_WALLET_ISSUER_ID!;
  return { issuer, classId: `${issuer}.reading_room_loyalty`, objectId: `${issuer}.${member.id.replaceAll("-", "_")}` };
}

export async function makeGoogleSaveUrl(member: Member) {
  if (passEntryConfigured()) return createOrUpdatePassEntryPass(member);
  if (!googleConfigured()) throw new Error("GOOGLE_WALLET_NOT_CONFIGURED");
  const auth = googleAuth();
  const wallet = google.walletobjects({ version: "v1", auth });
  const { classId, objectId } = googleIds(member);
  try {
    await wallet.loyaltyclass.get({ resourceId: classId });
  } catch (error) {
    const status = (error as { code?: number }).code;
    if (status !== 404) throw error;
    const classBody: Record<string, unknown> = {
      id: classId,
      issuerName: process.env.APPLE_ORGANIZATION_NAME ?? CAFE_NAME,
      programName: CAFE_NAME,
      hexBackgroundColor: "#653870",
      reviewStatus: "UNDER_REVIEW",
    };
    if (process.env.GOOGLE_WALLET_LOGO_URL) classBody.programLogo = {
      sourceUri: { uri: process.env.GOOGLE_WALLET_LOGO_URL },
      contentDescription: { defaultValue: { language: "en", value: `${CAFE_NAME} logo` } },
    };
    await wallet.loyaltyclass.insert({ requestBody: classBody });
  }
  const privateKey = await importPKCS8(process.env.GOOGLE_WALLET_PRIVATE_KEY!.replace(/\\n/g, "\n"), "RS256");
  const saveObject = {
    id: objectId,
    classId,
    state: "ACTIVE",
    accountId: member.id.replaceAll("-", "").slice(0, 20),
    accountName: "Member",
    ...googlePoints(member),
    barcode: { type: "QR_CODE", value: member.member_code, alternateText: "Pay first, then show this code" },
    ...(googleLocations(member.location_opt_in) ? { merchantLocations: googleLocations(member.location_opt_in) } : {}),
    notifyPreference: "NOTIFY_ON_UPDATE",
  };
  const jwt = await new SignJWT({ origins: [process.env.GOOGLE_WALLET_ORIGIN ?? "http://localhost:3000"], typ: "savetowallet", payload: { loyaltyObjects: [saveObject] } })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(process.env.GOOGLE_WALLET_CLIENT_EMAIL!)
    .setAudience("google")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(privateKey);
  return `https://pay.google.com/gp/v/save/${jwt}`;
}

// Throws when any provider fails, so the caller can retry with the current balance.
export async function syncWalletPasses(member: Member) {
  const results = await Promise.allSettled([
    appleConfigured() ? updateApplePass(member) : passEntryConfigured() ? updateHostedPassEntry(member) : Promise.resolve(),
    googleConfigured() ? updateGooglePass(member) : Promise.resolve(),
  ]);
  const errors = results.flatMap((result) => result.status === "rejected" ? [result.reason] : []);
  if (errors.length) throw new AggregateError(errors, "Wallet update failed");
}

async function updateHostedPassEntry(member: Member) {
  const result = await pool.query<{ wallet_apple_serial: string | null }>("SELECT wallet_apple_serial FROM members WHERE id = $1", [member.id]);
  const passId = result.rows[0]?.wallet_apple_serial;
  if (!passId) return;
  await passEntryRequest(`/passes/${encodeURIComponent(passId)}`, {
    method: "PATCH",
    body: JSON.stringify({
      pass: passEntryFields(member),
      message: walletMessage(member),
    }),
  });
}

async function updateApplePass(member: Member) {
  const devices = await pool.query<{ push_token: string }>("SELECT DISTINCT push_token FROM apple_wallet_devices WHERE pass_serial = $1", [member.id]);
  if (!devices.rowCount) return;
  const gone = await sendApns("https://api.push.apple.com", devices.rows.map((device) => device.push_token), {
    topic: process.env.APPLE_PASS_TYPE_ID!, type: "background", priority: "5", payload: { aps: {} },
  });
  if (gone.length) await pool.query("DELETE FROM apple_wallet_devices WHERE pass_serial = $1 AND push_token = ANY($2)", [member.id, gone]);
}

async function updateGooglePass(member: Member) {
  const wallet = google.walletobjects({ version: "v1", auth: googleAuth() });
  try {
    await wallet.loyaltyobject.patch(
      { resourceId: googleIds(member).objectId, requestBody: { ...googlePoints(member), notifyPreference: "NOTIFY_ON_UPDATE" } },
      { timeout: 15_000 },
    );
  } catch (error) {
    // The customer never saved this card to Google Wallet, so there is nothing to update.
    if (Number((error as { status?: number; code?: number }).status ?? (error as { code?: number }).code) !== 404) throw error;
  }
}
