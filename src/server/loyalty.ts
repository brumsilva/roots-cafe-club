import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import type { PoolClient } from "pg";
import { pool, withTransaction } from "@/server/db";
import { ensureSchema } from "@/server/schema";

const configuredRewardStamps = Number.parseInt(process.env.REWARD_STAMPS ?? "10", 10);
export const REWARD_STAMPS = Number.isFinite(configuredRewardStamps) ? Math.max(1, configuredRewardStamps) : 10;
export const CAFE_NAME = process.env.CAFE_NAME ?? "Roots Café";
export const REWARD_UNIT_COST_EUR = process.env.REWARD_UNIT_COST_EUR ? Number(process.env.REWARD_UNIT_COST_EUR) : null;

let readyPromise: Promise<void> | undefined;

export function ensureReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      await ensureSchema();
      const email = process.env.STAFF_EMAIL?.toLowerCase();
      const password = process.env.STAFF_PASSWORD;
      if (!email || !password) return;
      const existing = await pool.query("SELECT id FROM staff WHERE email = $1", [email]);
      if (existing.rowCount) return;
      const salt = randomBytes(16).toString("hex");
      const hash = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
      await pool.query("INSERT INTO staff (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING", [email, hash]);
    })().catch((error) => {
      readyPromise = undefined;
      throw error;
    });
  }
  return readyPromise;
}

export async function verifyStaff(email: string, password: string) {
  await ensureReady();
  const result = await pool.query<{ id: string; email: string; password_hash: string }>(
    "SELECT id, email, password_hash FROM staff WHERE email = $1 AND active = TRUE", [email.toLowerCase()],
  );
  const row = result.rows[0];
  if (!row) return null;
  const [salt, expectedHex] = row.password_hash.split(":");
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return { id: row.id, email: row.email };
}

export type CustomerProfile = {
  id: string; first_name: string; last_name: string; gender: string | null; email: string; phone: string;
  member: Member;
};

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

function passwordMatches(password: string, passwordHash: string) {
  const [salt, expectedHex] = passwordHash.split(":");
  if (!salt || !expectedHex) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function registerCustomer(input: {
  firstName: string; lastName: string; gender?: string; email: string; phone: string; password: string;
  locationOptIn: boolean; claimMemberCode?: string;
}) {
  await ensureReady();
  return withTransaction(async (client) => {
    const account = await client.query<{ id: string }>(
      `INSERT INTO customer_accounts (first_name, last_name, gender, email, phone, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [input.firstName.trim(), input.lastName.trim(), input.gender ?? null, input.email.trim().toLowerCase(), input.phone.trim(), hashPassword(input.password)],
    );
    let memberId: string;
    let code: string;
    if (input.claimMemberCode) {
      const claimed = await client.query<{ id: string; member_code: string }>(
        `UPDATE members SET account_id = $1, location_opt_in = $2, updated_at = now()
         WHERE member_code = $3 AND account_id IS NULL RETURNING id, member_code`,
        [account.rows[0].id, input.locationOptIn, input.claimMemberCode],
      );
      if (!claimed.rowCount) throw new Error("CARD_CLAIM_FAILED");
      memberId = claimed.rows[0].id;
      code = claimed.rows[0].member_code;
    } else {
      code = randomBytes(24).toString("base64url");
      const created = await client.query<{ id: string; member_code: string }>(
        `INSERT INTO members (member_code, location_opt_in, account_id) VALUES ($1, $2, $3) RETURNING id, member_code`,
        [code, input.locationOptIn, account.rows[0].id],
      );
      memberId = created.rows[0].id;
    }
    return { customerId: account.rows[0].id, memberId, code };
  });
}

export async function verifyCustomer(email: string, password: string) {
  await ensureReady();
  const result = await pool.query<{ id: string; email: string; password_hash: string }>(
    "SELECT id, email, password_hash FROM customer_accounts WHERE email = $1", [email.trim().toLowerCase()],
  );
  const row = result.rows[0];
  if (!row || !passwordMatches(password, row.password_hash)) return null;
  return { id: row.id, email: row.email };
}

export async function getCustomerProfile(accountId: string): Promise<CustomerProfile | null> {
  await ensureReady();
  const result = await pool.query<CustomerProfile>(
    `SELECT c.id, c.first_name, c.last_name, c.gender, c.email, c.phone,
      json_build_object('id', m.id, 'member_code', m.member_code,
        'balance', COALESCE((SELECT SUM(stamps_delta) FROM loyalty_events WHERE member_id = m.id), 0)::int,
        'created_at', m.created_at, 'location_opt_in', m.location_opt_in) AS member
     FROM customer_accounts c JOIN members m ON m.account_id = c.id WHERE c.id = $1`, [accountId],
  );
  const profile = result.rows[0];
  if (!profile) return null;
  return { ...profile, member: { ...profile.member, rewardStamps: REWARD_STAMPS } as Member };
}

export type Member = { id: string; member_code: string; balance: number; created_at: string; location_opt_in: boolean };
export async function getMemberByCode(code: string) {
  await ensureReady();
  const result = await pool.query<Member & { first_name: string | null; last_name: string | null; email: string | null }>(
    `SELECT m.id, m.member_code, COALESCE(SUM(e.stamps_delta), 0)::int AS balance, m.created_at, m.location_opt_in,
       c.first_name, c.last_name, c.email
     FROM members m LEFT JOIN loyalty_events e ON e.member_id = m.id
     LEFT JOIN customer_accounts c ON c.id = m.account_id
     WHERE m.member_code = $1 GROUP BY m.id, c.first_name, c.last_name, c.email`, [code],
  );
  return result.rows[0] ?? null;
}

export async function getMemberById(id: string) {
  await ensureReady();
  const result = await pool.query<Member>(
    `SELECT m.id, m.member_code, COALESCE(SUM(e.stamps_delta), 0)::int AS balance, m.created_at, m.location_opt_in
     FROM members m LEFT JOIN loyalty_events e ON e.member_id = m.id
     WHERE m.id = $1 GROUP BY m.id`, [id],
  );
  return result.rows[0] ?? null;
}

async function balanceFor(client: PoolClient, memberId: string) {
  const result = await client.query<{ balance: number }>(
    "SELECT COALESCE(SUM(stamps_delta), 0)::int AS balance FROM loyalty_events WHERE member_id = $1", [memberId],
  );
  return Number(result.rows[0].balance);
}

export async function addPurchase(code: string, staffId: string, quantity: number, idempotencyKey?: string) {
  return withTransaction(async (client) => {
    const member = await client.query<{ id: string }>("SELECT id FROM members WHERE member_code = $1 FOR UPDATE", [code]);
    if (!member.rowCount) throw new Error("MEMBER_NOT_FOUND");
    const memberId = member.rows[0].id;
    const previousBalance = await balanceFor(client, memberId);
    if (idempotencyKey) {
      const existing = await client.query("SELECT id, created_at FROM loyalty_events WHERE idempotency_key = $1", [idempotencyKey]);
      if (existing.rowCount) return { balance: await balanceFor(client, memberId), previousBalance, event: existing.rows[0], memberId, inserted: false };
    }
    const event = await client.query(
      `INSERT INTO loyalty_events (member_id, staff_id, event_type, stamps_delta, note, idempotency_key)
       VALUES ($1, $2, 'purchase', $3, $4, $5) RETURNING id, created_at`,
      [memberId, staffId, quantity, `${quantity} café(s) elegível(is)`, idempotencyKey ?? randomUUID()],
    );
    return { balance: await balanceFor(client, memberId), previousBalance, event: event.rows[0], memberId, inserted: true };
  });
}

export async function redeemReward(code: string, staffId: string, idempotencyKey?: string) {
  return withTransaction(async (client) => {
    const member = await client.query<{ id: string }>("SELECT id FROM members WHERE member_code = $1 FOR UPDATE", [code]);
    if (!member.rowCount) throw new Error("MEMBER_NOT_FOUND");
    const memberId = member.rows[0].id;
    if (idempotencyKey) {
      const existing = await client.query("SELECT id, created_at FROM loyalty_events WHERE idempotency_key = $1", [idempotencyKey]);
      if (existing.rowCount) return { balance: await balanceFor(client, memberId), event: existing.rows[0], memberId };
    }
    const balance = await balanceFor(client, memberId);
    if (balance < REWARD_STAMPS) throw new Error("REWARD_NOT_AVAILABLE");
    const event = await client.query(
      `INSERT INTO loyalty_events (member_id, staff_id, event_type, stamps_delta, note, idempotency_key)
       VALUES ($1, $2, 'redemption', $3, 'Café padrão grátis resgatado', $4) RETURNING id, created_at`,
      [memberId, staffId, -REWARD_STAMPS, idempotencyKey ?? randomUUID()],
    );
    return { balance: await balanceFor(client, memberId), event: event.rows[0], memberId };
  });
}

export async function adjustBalance(code: string, staffId: string, delta: number, note: string) {
  return withTransaction(async (client) => {
    const member = await client.query<{ id: string }>("SELECT id FROM members WHERE member_code = $1 FOR UPDATE", [code]);
    if (!member.rowCount) throw new Error("MEMBER_NOT_FOUND");
    const memberId = member.rows[0].id;
    const balance = await balanceFor(client, memberId);
    if (balance + delta < 0) throw new Error("NEGATIVE_BALANCE");
    const event = await client.query(
      `INSERT INTO loyalty_events (member_id, staff_id, event_type, stamps_delta, note)
       VALUES ($1, $2, 'adjustment', $3, $4) RETURNING id, created_at`, [memberId, staffId, delta, note],
    );
    return { balance: await balanceFor(client, memberId), event: event.rows[0], memberId };
  });
}

export async function getDashboardData() {
  await ensureReady();
  const [summary, recent] = await Promise.all([
    pool.query(`WITH member_visits AS (
        SELECT m.id, COUNT(e.id) FILTER (WHERE e.event_type = 'purchase')::int AS visits
        FROM members m LEFT JOIN loyalty_events e ON e.member_id = m.id GROUP BY m.id
      ) SELECT COUNT(*)::int AS members,
        COALESCE(SUM(visits), 0)::int AS purchases,
        COUNT(*) FILTER (WHERE visits >= 2)::int AS repeat_members,
        CASE WHEN COUNT(*) = 0 THEN 0 ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE visits >= 2) / COUNT(*))::int END AS repeat_rate,
        (SELECT COUNT(*)::int FROM loyalty_events WHERE event_type = 'redemption') AS rewards
      FROM member_visits`),
    pool.query(`SELECT e.id, e.event_type, e.stamps_delta, e.note, e.created_at,
      m.member_code, s.email AS staff_email
      FROM loyalty_events e JOIN members m ON m.id = e.member_id
      LEFT JOIN staff s ON s.id = e.staff_id ORDER BY e.created_at DESC LIMIT 12`),
  ]);
  const row = summary.rows[0];
  const unitCost = REWARD_UNIT_COST_EUR !== null && Number.isFinite(REWARD_UNIT_COST_EUR) && REWARD_UNIT_COST_EUR >= 0 ? REWARD_UNIT_COST_EUR : null;
  return { summary: { ...row, estimated_reward_cost_eur: unitCost === null ? null : Number(row.rewards) * unitCost }, recent: recent.rows };
}
