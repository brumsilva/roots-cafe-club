import { readFile } from "node:fs/promises";
import path from "node:path";
import { connect } from "node:http2";
import { google } from "googleapis";
import { SignJWT, importPKCS8 } from "jose";
import { PKPass } from "passkit-generator";
import type { Member } from "@/server/loyalty";
import { CAFE_NAME, REWARD_STAMPS } from "@/server/loyalty";

const appleConfigured = () => Boolean(process.env.APPLE_PASS_TYPE_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_ORGANIZATION_NAME && process.env.APPLE_SIGNER_CERT_PATH && process.env.APPLE_SIGNER_KEY_PATH && process.env.APPLE_WWDR_CERT_PATH && process.env.APPLE_WEB_SERVICE_URL && process.env.APPLE_APNS_KEY_PATH && process.env.APPLE_APNS_KEY_ID);
const passNinjaConfigured = () => Boolean(process.env.PASSNINJA_API_KEY && process.env.PASSNINJA_ACCOUNT_ID && process.env.PASSNINJA_APPLE_TEMPLATE_ID);
const passEntryTemplateId = () => process.env.PASSENTRY_TEMPLATE_ID ?? process.env.PASSENTRY_APPLE_TEMPLATE_ID;
const passEntryConfigured = () => Boolean(process.env.PASSENTRY_API_KEY && passEntryTemplateId());
const googleConfigured = () => Boolean(process.env.GOOGLE_WALLET_ISSUER_ID && process.env.GOOGLE_WALLET_CLIENT_EMAIL && process.env.GOOGLE_WALLET_PRIVATE_KEY && process.env.GOOGLE_WALLET_LOGO_URL);

export function walletAvailability() {
  const hostedApple = (passEntryConfigured() || passNinjaConfigured()) && !appleConfigured();
  return { apple: appleConfigured() || hostedApple, appleHosted: hostedApple, google: googleConfigured() || passEntryConfigured() };
}

type PassNinjaPass = { id?: string; serialNumber?: string; urls?: { landing?: string } };
type PassEntryPass = { data?: { id?: string; attributes?: { id?: string; downloadUrl?: string; status?: string } } };

function passNinjaFields(member: Member) {
  const barcodeField = process.env.PASSNINJA_FIELD_BARCODE ?? "barcode.data";
  const balanceField = process.env.PASSNINJA_FIELD_BALANCE ?? "loyalty.balance";
  const progressField = process.env.PASSNINJA_FIELD_PROGRESS ?? "loyalty.progress";
  return {
    [barcodeField]: member.member_code,
    [balanceField]: String(member.balance),
    [progressField]: `${Math.min(member.balance, REWARD_STAMPS)}/${REWARD_STAMPS}`,
  };
}

async function passNinjaRequest(pathname: string, init: RequestInit = {}) {
  const response = await fetch(`https://api.passninja.com/v1${pathname}`, {
    ...init,
    headers: {
      "X-API-KEY": process.env.PASSNINJA_API_KEY!,
      "X-ACCOUNT-ID": process.env.PASSNINJA_ACCOUNT_ID!,
      "Content-Type": "application/json",
      ...init.headers,
    },
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => ({})) as PassNinjaPass & { error?: string; message?: string };
  if (!response.ok) {
    const error = new Error(`PassNinja returned ${response.status}: ${body.message ?? body.error ?? "request failed"}`);
    Object.assign(error, { status: response.status });
    throw error;
  }
  return body;
}

function passEntryFields(member: Member) {
  const stampField = process.env.PASSENTRY_FIELD_STAMPS ?? "stamp_field";
  return {
    barcode: { enabled: true, type: "qr", source: "custom", value: member.member_code, displayText: true },
    [stampField]: { value: String(Math.min(member.balance, REWARD_STAMPS)) },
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

async function createOrUpdatePassEntryPass(member: Member) {
  if (!passEntryConfigured()) throw new Error("PASSENTRY_NOT_CONFIGURED");
  const { pool } = await import("@/server/db");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`wallet-pass:${member.id}`]);
    const stored = await client.query<{ wallet_apple_serial: string | null }>("SELECT wallet_apple_serial FROM members WHERE id = $1 FOR UPDATE", [member.id]);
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
            message: `Roots Café: ${Math.max(REWARD_STAMPS - member.balance, 0)} cafés até o próximo grátis.`,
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
    ? [{ name: CAFE_NAME, latitude: lat, longitude: lon, radius: 100, message: "Uma pausa para o café está por perto. Veja seu saldo no cartão." }]
    : undefined;
  return passEntryRequest(`/passes?${query}`, {
    method: "POST",
    body: JSON.stringify({ pass: passEntryFields(member), ...(locations ? { locations } : {}) }),
  });
}

function passNinjaLandingURL(pass: PassNinjaPass) {
  const url = pass.urls?.landing;
  if (!url) throw new Error("PassNinja did not return an installation URL");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !["i.installpass.es", "installpass.es"].includes(parsed.hostname)) {
    throw new Error("PassNinja returned an unexpected installation URL");
  }
  return parsed.toString();
}

export async function createOrGetHostedApplePass(member: Member) {
  if (passEntryConfigured()) return createOrUpdatePassEntryPass(member);
  if (!passNinjaConfigured()) throw new Error("PASSNINJA_NOT_CONFIGURED");
  const { pool } = await import("@/server/db");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`wallet-pass:${member.id}`]);
    const stored = await client.query<{ wallet_apple_serial: string | null }>("SELECT wallet_apple_serial FROM members WHERE id = $1 FOR UPDATE", [member.id]);
    if (!stored.rowCount) throw new Error("MEMBER_NOT_FOUND");

    const templateId = encodeURIComponent(process.env.PASSNINJA_APPLE_TEMPLATE_ID!);
    const passId = stored.rows[0].wallet_apple_serial;
    let pass: PassNinjaPass;
    if (passId) {
      try {
        pass = await passNinjaRequest(`/passes/${templateId}/${encodeURIComponent(passId)}`);
        const updated = await passNinjaRequest(`/passes/${templateId}/${encodeURIComponent(passId)}`, {
          method: "PATCH",
          body: JSON.stringify({ pass: passNinjaFields(member) }),
        });
        pass = { ...pass, ...updated, urls: updated.urls ?? pass.urls };
      } catch (error) {
        if ((error as { status?: number }).status !== 404) throw error;
        pass = await issuePassNinjaPass(templateId, member);
      }
    } else {
      pass = await issuePassNinjaPass(templateId, member);
    }
    const serial = pass.id ?? pass.serialNumber;
    if (!serial) throw new Error("PassNinja did not return a pass identifier");
    await client.query("UPDATE members SET wallet_apple_serial = $1 WHERE id = $2", [serial, member.id]);
    await client.query("COMMIT");
    return passNinjaLandingURL(pass);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function issuePassNinjaPass(templateId: string, member: Member) {
  return passNinjaRequest("/passes", {
    method: "POST",
    body: JSON.stringify({ passTemplate: templateId, pass: passNinjaFields(member) }),
  });
}

function locationPayload(optIn: boolean) {
  if (!optIn) return undefined;
  const lat = Number(process.env.CAFE_LATITUDE);
  const lon = Number(process.env.CAFE_LONGITUDE);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !process.env.CAFE_LATITUDE || !process.env.CAFE_LONGITUDE) return undefined;
  return [{ latitude: lat, longitude: lon, relevantText: `Uma pausa para o café está por perto. Veja seu saldo no cartão.` }];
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
    description: "Cartão de fidelidade da cafeteria",
    serialNumber: member.id,
    authenticationToken: member.member_code,
    webServiceURL: process.env.APPLE_WEB_SERVICE_URL!,
    backgroundColor: "rgb(84, 40, 95)",
    foregroundColor: "rgb(255, 253, 251)",
    labelColor: "rgb(240, 177, 132)",
    logoText: CAFE_NAME,
  });
  const locations = locationPayload(member.location_opt_in);
  if (locations) pass.setLocations(...locations);
  pass.primaryFields.push({ key: "progress", label: "CAFÉS", value: `${member.balance} / ${REWARD_STAMPS}` });
  pass.secondaryFields.push({ key: "next", label: "PRÓXIMO CAFÉ GRÁTIS", value: member.balance >= REWARD_STAMPS ? "Disponível para resgate" : `Faltam ${Math.max(REWARD_STAMPS - member.balance, 0)}` });
  pass.backFields.push({ key: "terms", label: "Como funciona", value: `A cada ${REWARD_STAMPS} cafés elegíveis, ganhe um café padrão. Extras e bebidas premium são cobrados à parte.` });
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
      hexBackgroundColor: "#54285f",
      reviewStatus: "UNDER_REVIEW",
    };
    if (process.env.GOOGLE_WALLET_LOGO_URL) classBody.programLogo = {
      sourceUri: { uri: process.env.GOOGLE_WALLET_LOGO_URL },
      contentDescription: { defaultValue: { language: "pt-BR", value: `Logotipo do ${CAFE_NAME}` } },
    };
    await wallet.loyaltyclass.insert({ requestBody: classBody });
  }
  const privateKey = await importPKCS8(process.env.GOOGLE_WALLET_PRIVATE_KEY!.replace(/\\n/g, "\n"), "RS256");
  const saveObject = {
    id: objectId,
    classId,
    state: "ACTIVE",
    accountId: member.id.replaceAll("-", "").slice(0, 20),
    accountName: "Cliente",
    loyaltyPoints: { label: "CAFÉS", balance: { string: `${member.balance}/${REWARD_STAMPS}` } },
    barcode: { type: "QR_CODE", value: member.member_code, alternateText: "Mostrar ao funcionário" },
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

export async function syncWalletPasses(member: Member) {
  const results = await Promise.allSettled([
    appleConfigured() ? updateApplePass(member) : Promise.resolve(),
    !appleConfigured() && passEntryConfigured() ? updateHostedPassEntry(member) : !appleConfigured() && passNinjaConfigured() ? updateHostedApplePass(member) : Promise.resolve(),
    googleConfigured() ? updateGooglePass(member) : Promise.resolve(),
  ]);
  for (const result of results) if (result.status === "rejected") console.error("Wallet sync failed", result.reason);
  return results;
}

async function updateHostedPassEntry(member: Member) {
  const { pool } = await import("@/server/db");
  const result = await pool.query<{ wallet_apple_serial: string | null }>("SELECT wallet_apple_serial FROM members WHERE id = $1", [member.id]);
  const passId = result.rows[0]?.wallet_apple_serial;
  if (!passId) return;
  await passEntryRequest(`/passes/${encodeURIComponent(passId)}`, {
    method: "PATCH",
    body: JSON.stringify({
      pass: passEntryFields(member),
      message: `Roots Café: ${Math.max(REWARD_STAMPS - member.balance, 0)} cafés até o próximo grátis.`,
    }),
  });
}

async function updateHostedApplePass(member: Member) {
  const { pool } = await import("@/server/db");
  const result = await pool.query<{ wallet_apple_serial: string | null }>("SELECT wallet_apple_serial FROM members WHERE id = $1", [member.id]);
  const passId = result.rows[0]?.wallet_apple_serial;
  if (!passId) return;
  const templateId = encodeURIComponent(process.env.PASSNINJA_APPLE_TEMPLATE_ID!);
  await passNinjaRequest(`/passes/${templateId}/${encodeURIComponent(passId)}`, {
    method: "PATCH",
    body: JSON.stringify({ pass: passNinjaFields(member) }),
  });
}

async function updateApplePass(member: Member) {
  const privateKeyPem = process.env.APPLE_APNS_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if ((!process.env.APPLE_APNS_KEY_PATH && !privateKeyPem) || !process.env.APPLE_APNS_KEY_ID) return;
  const { pool } = await import("@/server/db");
  const result = await pool.query<{ device_library_identifier: string; push_token: string }>("SELECT device_library_identifier, push_token FROM apple_wallet_devices WHERE pass_serial = $1", [member.id]);
  if (!result.rows.length) return;
  const keyPem = privateKeyPem ?? await readFile(process.env.APPLE_APNS_KEY_PATH!, "utf8");
  const key = await importPKCS8(keyPem, "ES256");
  const bearer = await new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: process.env.APPLE_APNS_KEY_ID! }).setIssuer(process.env.APPLE_TEAM_ID!).setIssuedAt().sign(key);
  const session = connect("https://api.push.apple.com");
  try {
    await new Promise<void>((resolve, reject) => {
      session.once("connect", resolve);
      session.once("error", reject);
    });
    await Promise.all(result.rows.map(({ device_library_identifier, push_token }) => new Promise<void>((resolve, reject) => {
      const request = session.request({
        ":method": "POST",
        ":path": `/3/device/${push_token}`,
        authorization: `bearer ${bearer}`,
        "apns-topic": process.env.APPLE_PASS_TYPE_ID!,
        "apns-push-type": "background",
        "apns-priority": "5",
        "content-type": "application/json",
      });
      request.on("response", (headers) => {
        const status = Number(headers[":status"] ?? 0);
        request.on("data", () => undefined);
        request.on("end", async () => {
          if (status >= 200 && status < 300) return resolve();
          if (status === 410) await pool.query("DELETE FROM apple_wallet_devices WHERE device_library_identifier = $1 AND pass_serial = $2", [device_library_identifier, member.id]);
          reject(new Error(`APNs returned ${status}`));
        });
      });
      request.on("error", reject);
      request.end(JSON.stringify({ aps: {} }));
    })));
  } finally {
    session.close();
  }
}

async function updateGooglePass(member: Member) {
  const auth = googleAuth();
  const wallet = google.walletobjects({ version: "v1", auth });
  const { objectId } = googleIds(member);
  await wallet.loyaltyobject.patch({ resourceId: objectId, requestBody: { loyaltyPoints: { label: "CAFÉS", balance: { string: `${member.balance}/${REWARD_STAMPS}` } }, notifyPreference: "NOTIFY_ON_UPDATE" } });
}
