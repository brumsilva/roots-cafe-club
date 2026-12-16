import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { PoolClient } from "pg";
import { pool, withTransaction } from "@/server/db";

export const CAFE_NAME = process.env.CAFE_NAME ?? "Roots";
export const REWARD_UNIT_COST_EUR = process.env.REWARD_UNIT_COST_EUR ? Number(process.env.REWARD_UNIT_COST_EUR) : null;
/** The card every older client means when it names no program. */
export const DEFAULT_PROGRAM = "coffee";

const scryptAsync = promisify<string, string, number, Buffer>(scrypt);

// ─── Staff ────────────────────────────────────────────────────────────────────

export type StaffRole = "owner" | "manager" | "barista";
export type StaffUser = { id: string; email: string; role: StaffRole; name: string };
/** Changing a balance by hand, and reading customers' details, is for managers and owners only. */
export const MANAGERS: StaffRole[] = ["owner", "manager"];

let initialStaffPromise: Promise<void> | undefined;

// The schema comes from supabase/migrations; only the first staff account is created here, as the owner.
function ensureInitialStaff(): Promise<void> {
  if (!initialStaffPromise) {
    initialStaffPromise = (async () => {
      const email = process.env.STAFF_EMAIL?.toLowerCase();
      const password = process.env.STAFF_PASSWORD;
      if (!email || !password) return;
      const existing = await pool.query("SELECT id FROM staff WHERE email = $1", [email]);
      if (existing.rowCount) return;
      await pool.query("INSERT INTO staff (email, password_hash, role) VALUES ($1, $2, 'owner') ON CONFLICT (email) DO NOTHING", [email, await hashPassword(password)]);
    })().catch((error) => {
      initialStaffPromise = undefined;
      throw error;
    });
  }
  return initialStaffPromise;
}

const staffName = (row: { name: string | null; email: string }) => row.name?.trim() || row.email.split("@")[0];

export async function verifyStaff(email: string, password: string) {
  await ensureInitialStaff();
  const result = await pool.query<{ id: string; email: string; password_hash: string }>(
    "SELECT id, email, password_hash FROM staff WHERE email = $1 AND active = TRUE", [email.toLowerCase()],
  );
  const row = result.rows[0];
  if (!row || !await passwordMatches(password, row.password_hash)) return null;
  return { id: row.id, email: row.email };
}

/** The staff member as they are now: a role change or deactivation applies at the next request. */
export async function getActiveStaff(id: string): Promise<StaffUser | null> {
  const result = await pool.query<{ id: string; email: string; role: StaffRole; name: string | null }>(
    "SELECT id, email, role, name FROM staff WHERE id = $1 AND active = TRUE", [id],
  );
  const row = result.rows[0];
  return row ? { id: row.id, email: row.email, role: row.role, name: staffName(row) } : null;
}

export async function isActiveStaff(id: string) {
  return Boolean(await getActiveStaff(id));
}

// ─── Passwords ────────────────────────────────────────────────────────────────

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await scryptAsync(password, salt, 64)).toString("hex")}`;
}

async function passwordMatches(password: string, passwordHash: string) {
  const [salt, expectedHex] = passwordHash.split(":");
  if (!salt || !expectedHex) return false;
  const actual = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// ─── Programs and balances ────────────────────────────────────────────────────

export type Program = { id: string; name: string; itemName: string; reward: string; stampsRequired: number };
export type ProgramBalance = Program & {
  balance: number;
  /** Rewards the card holds now: stamps past the goal roll on to the next card. */
  ready: number;
  /** Stamps on the card being filled. */
  progress: number;
  redeemed: number;
};

export async function getPrograms(client: Pick<PoolClient, "query"> = pool): Promise<Program[]> {
  const result = await client.query<{ id: string; name: string; item_name: string; reward: string; stamps_required: number }>(
    "SELECT id, name, item_name, reward, stamps_required FROM loyalty_programs WHERE active ORDER BY position, id",
  );
  return result.rows.map((row) => ({ id: row.id, name: row.name, itemName: row.item_name, reward: row.reward, stampsRequired: row.stamps_required }));
}

export function programBalance(program: Program, balance: number, redeemed = 0): ProgramBalance {
  const safe = Math.max(0, balance);
  return { ...program, balance: safe, ready: Math.floor(safe / program.stampsRequired), progress: safe % program.stampsRequired, redeemed };
}

async function balancesFor(memberIds: string[], client: Pick<PoolClient, "query"> = pool) {
  const [programs, sums] = await Promise.all([
    getPrograms(client),
    memberIds.length ? client.query<{ member_id: string; program_id: string; balance: number; redeemed: number }>(
      `SELECT member_id, program_id, COALESCE(SUM(stamps_delta), 0)::int AS balance,
         COUNT(*) FILTER (WHERE event_type = 'redemption')::int AS redeemed
       FROM loyalty_events WHERE member_id = ANY($1) GROUP BY member_id, program_id`, [memberIds],
    ) : Promise.resolve({ rows: [] }),
  ]);
  const byMember = new Map<string, ProgramBalance[]>();
  for (const id of memberIds) {
    byMember.set(id, programs.map((program) => {
      const row = sums.rows.find((sum) => sum.member_id === id && sum.program_id === program.id);
      return programBalance(program, row?.balance ?? 0, row?.redeemed ?? 0);
    }));
  }
  return byMember;
}

export type Member = {
  id: string; member_code: string; created_at: string; location_opt_in: boolean; marketing_opt_in: boolean;
  /** Coffee balance and goal, kept at the top level for the Wallet passes and older app builds. */
  balance: number; rewardStamps: number;
  programs: ProgramBalance[];
};

type MemberRow = { id: string; member_code: string; created_at: string; location_opt_in: boolean; marketing_opt_in: boolean; first_name: string | null; last_name: string | null; email: string | null };

async function loadMember(where: "m.member_code = $1" | "m.id = $1" | "m.account_id = $1", value: string) {
  const result = await pool.query<MemberRow>(
    `SELECT m.id, m.member_code, m.created_at, m.location_opt_in, m.marketing_opt_in, c.first_name, c.last_name, c.email
     FROM members m LEFT JOIN customer_accounts c ON c.id = m.account_id
     WHERE ${where} AND m.closed_at IS NULL`, [value],
  );
  const row = result.rows[0];
  if (!row) return null;
  const programs = (await balancesFor([row.id])).get(row.id) ?? [];
  const coffee = programs.find((program) => program.id === DEFAULT_PROGRAM) ?? programs[0];
  return { ...row, balance: coffee?.balance ?? 0, rewardStamps: coffee?.stampsRequired ?? 10, programs };
}

export async function getMemberByCode(code: string) {
  return loadMember("m.member_code = $1", code);
}

export async function getMemberById(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return loadMember("m.id = $1", id);
}

// ─── Customers ────────────────────────────────────────────────────────────────

export type CustomerProfile = {
  id: string; first_name: string; last_name: string; gender: string | null; email: string; phone: string; created_at: string;
  member: Member;
};

export async function registerCustomer(input: {
  firstName: string; lastName: string; gender?: string; email: string; phone: string; password: string;
  locationOptIn: boolean; marketingOptIn?: boolean; claimMemberCode?: string;
}) {
  const passwordHash = await hashPassword(input.password);
  return withTransaction(async (client) => {
    const account = await client.query<{ id: string }>(
      `INSERT INTO customer_accounts (first_name, last_name, gender, email, phone, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [input.firstName.trim(), input.lastName.trim(), input.gender ?? null, input.email.trim().toLowerCase(), input.phone.trim(), passwordHash],
    );
    let memberId: string;
    let code: string;
    if (input.claimMemberCode) {
      const claimed = await client.query<{ id: string; member_code: string }>(
        `UPDATE members SET account_id = $1, location_opt_in = $2, marketing_opt_in = $3, updated_at = now()
         WHERE member_code = $4 AND account_id IS NULL AND closed_at IS NULL RETURNING id, member_code`,
        [account.rows[0].id, input.locationOptIn, input.marketingOptIn ?? false, input.claimMemberCode],
      );
      if (!claimed.rowCount) throw new Error("CARD_CLAIM_FAILED");
      memberId = claimed.rows[0].id;
      code = claimed.rows[0].member_code;
    } else {
      code = randomBytes(24).toString("base64url");
      const created = await client.query<{ id: string; member_code: string }>(
        `INSERT INTO members (member_code, location_opt_in, marketing_opt_in, account_id) VALUES ($1, $2, $3, $4) RETURNING id, member_code`,
        [code, input.locationOptIn, input.marketingOptIn ?? false, account.rows[0].id],
      );
      memberId = created.rows[0].id;
    }
    return { customerId: account.rows[0].id, memberId, code };
  });
}

export async function verifyCustomer(email: string, password: string) {
  const result = await pool.query<{ id: string; email: string; password_hash: string }>(
    "SELECT id, email, password_hash FROM customer_accounts WHERE email = $1", [email.trim().toLowerCase()],
  );
  const row = result.rows[0];
  if (!row || !await passwordMatches(password, row.password_hash)) return null;
  return { id: row.id, email: row.email };
}

export async function getCustomerProfile(accountId: string): Promise<CustomerProfile | null> {
  const account = await pool.query<Omit<CustomerProfile, "member">>(
    "SELECT id, first_name, last_name, gender, email, phone, created_at FROM customer_accounts WHERE id = $1", [accountId],
  );
  if (!account.rowCount) return null;
  const member = await loadMember("m.account_id = $1", accountId);
  if (!member) return null;
  const card: Member = {
    id: member.id, member_code: member.member_code, created_at: member.created_at, location_opt_in: member.location_opt_in,
    marketing_opt_in: member.marketing_opt_in, balance: member.balance, rewardStamps: member.rewardStamps, programs: member.programs,
  };
  return { ...account.rows[0], member: card };
}

export async function updateCustomer(accountId: string, input: {
  firstName: string; lastName: string; gender: string | null; phone: string; marketingOptIn: boolean; locationOptIn: boolean;
}) {
  return withTransaction(async (client) => {
    const updated = await client.query(
      "UPDATE customer_accounts SET first_name = $2, last_name = $3, gender = $4, phone = $5 WHERE id = $1",
      [accountId, input.firstName.trim(), input.lastName.trim(), input.gender, input.phone],
    );
    if (!updated.rowCount) throw new Error("ACCOUNT_NOT_FOUND");
    const member = await client.query<{ id: string; location_opt_in: boolean }>(
      "SELECT id, location_opt_in FROM members WHERE account_id = $1 AND closed_at IS NULL FOR UPDATE", [accountId],
    );
    if (!member.rowCount) return;
    await client.query(
      "UPDATE members SET marketing_opt_in = $2, location_opt_in = $3, updated_at = now() WHERE id = $1",
      [member.rows[0].id, input.marketingOptIn, input.locationOptIn],
    );
    // The location reminder lives inside the Wallet pass, so a change has to reach the pass.
    if (member.rows[0].location_opt_in !== input.locationOptIn) await queueWalletUpdate(client, member.rows[0].id);
  });
}

/** Everything Roots keeps about a customer, in one file they can download. */
/** Changes a signed-in customer's password; the current one must match. */
export async function changeCustomerPassword(accountId: string, current: string, next: string) {
  const row = (await pool.query<{ password_hash: string }>("SELECT password_hash FROM customer_accounts WHERE id = $1", [accountId])).rows[0];
  if (!row) throw new Error("ACCOUNT_NOT_FOUND");
  if (!await passwordMatches(current, row.password_hash)) throw new Error("WRONG_PASSWORD");
  await pool.query("UPDATE customer_accounts SET password_hash = $2 WHERE id = $1", [accountId, await hashPassword(next)]);
}

export async function exportCustomerData(accountId: string) {
  const profile = await getCustomerProfile(accountId);
  if (!profile) return null;
  const events = await pool.query(
    `SELECT e.created_at, e.program_id AS card, e.event_type AS type, e.stamps_delta AS stamps, e.note
     FROM loyalty_events e WHERE e.member_id = $1 ORDER BY e.created_at`, [profile.member.id],
  );
  const devices = await pool.query<{ count: number }>(
    "SELECT COUNT(*)::int AS count FROM customer_push_devices WHERE member_id = $1", [profile.member.id],
  );
  return {
    exportedAt: new Date().toISOString(),
    account: {
      firstName: profile.first_name, lastName: profile.last_name, gender: profile.gender,
      email: profile.email, mobile: profile.phone, createdAt: profile.created_at,
    },
    choices: { newsAndOffers: profile.member.marketing_opt_in, reminderNearTheShop: profile.member.location_opt_in, phonesWithNotifications: devices.rows[0].count },
    cards: profile.member.programs.map((program) => ({ card: program.name, stamps: program.balance, goal: program.stampsRequired, rewardsReady: program.ready, rewardsRedeemed: program.redeemed })),
    history: events.rows,
  };
}

/**
 * Deletes the account. The card is closed and its code replaced, so the QR and Wallet pass stop
 * working; the ledger rows stay only as unnamed totals, because the ledger is never rewritten.
 */
export async function deleteCustomer(accountId: string, password: string) {
  const account = await pool.query<{ password_hash: string }>("SELECT password_hash FROM customer_accounts WHERE id = $1", [accountId]);
  if (!account.rowCount) throw new Error("ACCOUNT_NOT_FOUND");
  if (!await passwordMatches(password, account.rows[0].password_hash)) throw new Error("WRONG_PASSWORD");
  await withTransaction(async (client) => {
    const member = await client.query<{ id: string }>("SELECT id FROM members WHERE account_id = $1 FOR UPDATE", [accountId]);
    for (const { id } of member.rows) {
      await client.query("DELETE FROM customer_push_devices WHERE member_id = $1", [id]);
      await client.query("DELETE FROM apple_wallet_devices WHERE pass_serial = $1", [id]);
      await client.query("DELETE FROM wallet_sync_queue WHERE member_id = $1", [id]);
      await client.query(
        `UPDATE members SET account_id = NULL, member_code = $2, wallet_apple_serial = NULL, location_opt_in = FALSE,
           marketing_opt_in = FALSE, closed_at = now(), updated_at = now() WHERE id = $1`,
        [id, `closed-${randomBytes(24).toString("base64url")}`],
      );
    }
    await client.query("DELETE FROM customer_accounts WHERE id = $1", [accountId]);
  });
}

// ─── Recording stamps ─────────────────────────────────────────────────────────

async function queueWalletUpdate(client: PoolClient, memberId: string) {
  await client.query(
    `INSERT INTO wallet_sync_queue AS q (member_id) VALUES ($1)
     ON CONFLICT (member_id) DO UPDATE SET version = q.version + 1, attempts = 0, next_attempt_at = now()`, [memberId],
  );
}

type EventType = "purchase" | "redemption" | "adjustment";
type StampLine = { program: string; type: EventType; delta: number; note: string; minimumBalance?: { value: number; error: string } };
export type ProgramChange = ProgramBalance & { previousBalance: number; added: number };

/**
 * Writes every line in one transaction, with the card locked. Each line gets its own key derived
 * from the request's key, so a retry after a lost response records nothing twice.
 */
async function recordEvents(code: string, staffId: string, lines: StampLine[], idempotencyKey?: string) {
  return withTransaction(async (client) => {
    const member = await client.query<{ id: string }>("SELECT id FROM members WHERE member_code = $1 AND closed_at IS NULL FOR UPDATE", [code]);
    if (!member.rowCount) throw new Error("MEMBER_NOT_FOUND");
    const memberId = member.rows[0].id;
    const programs = await getPrograms(client);
    for (const line of lines) if (!programs.some((program) => program.id === line.program)) throw new Error("UNKNOWN_PROGRAM");
    const before = (await balancesFor([memberId], client)).get(memberId)!;
    let inserted = false;
    const balances = new Map(before.map((program) => [program.id, program.balance]));
    for (const line of lines) {
      const key = idempotencyKey ? `${idempotencyKey}:${line.program}` : undefined;
      if (key) {
        const existing = await client.query<{ member_id: string; event_type: string; stamps_delta: number; program_id: string }>(
          "SELECT member_id, event_type, stamps_delta, program_id FROM loyalty_events WHERE idempotency_key = $1", [key],
        );
        const event = existing.rows[0];
        if (event) {
          if (event.member_id !== memberId || event.event_type !== line.type || event.stamps_delta !== line.delta || event.program_id !== line.program) throw new Error("IDEMPOTENCY_CONFLICT");
          continue;
        }
      }
      const current = balances.get(line.program) ?? 0;
      if (line.minimumBalance && current < line.minimumBalance.value) throw new Error(line.minimumBalance.error);
      await client.query(
        `INSERT INTO loyalty_events (member_id, staff_id, event_type, stamps_delta, note, idempotency_key, program_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [memberId, staffId, line.type, line.delta, line.note, key || randomUUID(), line.program],
      );
      balances.set(line.program, current + line.delta);
      inserted = true;
    }
    if (inserted) await queueWalletUpdate(client, memberId);
    const changes: ProgramChange[] = before.map((program) => {
      const balance = balances.get(program.id) ?? program.balance;
      const redeemedNow = lines.filter((line) => line.program === program.id && line.type === "redemption").length;
      return { ...programBalance(program, balance, program.redeemed + (inserted ? redeemedNow : 0)), previousBalance: program.balance, added: balance - program.balance };
    });
    const coffee = changes.find((program) => program.id === DEFAULT_PROGRAM) ?? changes[0];
    return {
      memberId, inserted, programs: changes,
      balance: coffee?.balance ?? 0, previousBalance: coffee?.previousBalance ?? 0, rewardStamps: coffee?.stampsRequired ?? 10,
    };
  });
}

export type PurchaseItems = Record<string, number>;

/** A sale at the counter: one stamp per eligible item, per card. A number means coffees. */
export function addPurchase(code: string, staffId: string, items: number | PurchaseItems, idempotencyKey?: string) {
  const entries = Object.entries(typeof items === "number" ? { [DEFAULT_PROGRAM]: items } : items).filter(([, quantity]) => quantity > 0);
  if (!entries.length) throw new Error("NOTHING_TO_ADD");
  return recordEvents(code, staffId, entries.map(([program, quantity]) => ({
    program, type: "purchase", delta: quantity, note: `${quantity} × ${program} from the counter`,
  })), idempotencyKey);
}

export async function redeemReward(code: string, staffId: string, idempotencyKey?: string, programId = DEFAULT_PROGRAM) {
  const program = (await getPrograms()).find((candidate) => candidate.id === programId);
  if (!program) throw new Error("UNKNOWN_PROGRAM");
  return recordEvents(code, staffId, [{
    program: program.id, type: "redemption", delta: -program.stampsRequired, note: `Redeemed: ${program.reward}`,
    minimumBalance: { value: program.stampsRequired, error: "REWARD_NOT_AVAILABLE" },
  }], idempotencyKey);
}

export function adjustBalance(code: string, staffId: string, delta: number, note: string, idempotencyKey?: string, programId = DEFAULT_PROGRAM) {
  return recordEvents(code, staffId, [{
    program: programId, type: "adjustment", delta, note, minimumBalance: { value: -delta, error: "NEGATIVE_BALANCE" },
  }], idempotencyKey);
}

export type HistoryRow = {
  id: string; event_type: EventType; stamps_delta: number; note: string | null; created_at: string; program_id: string;
  /** First name only: customers see who served them, never a full staff name or email. */
  staff_first_name: string | null;
};

/** A card's own ledger, newest first, for the customer's History and "Already enjoyed". */
export async function getMemberHistory(memberId: string, limit = 50) {
  const result = await pool.query<HistoryRow>(
    `SELECT e.id, e.event_type, e.stamps_delta, e.note, e.created_at, e.program_id,
       NULLIF(SPLIT_PART(COALESCE(NULLIF(TRIM(s.name), ''), ''), ' ', 1), '') AS staff_first_name
     FROM loyalty_events e LEFT JOIN staff s ON s.id = e.staff_id
     WHERE e.member_id = $1 ORDER BY e.created_at DESC, e.id LIMIT $2`, [memberId, limit],
  );
  return result.rows;
}

// ─── Promotions ───────────────────────────────────────────────────────────────

export async function getActivePromotions() {
  const result = await pool.query(
    `SELECT id, title, message, starts_at, ends_at, active FROM promotions
     WHERE active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now())
     ORDER BY created_at DESC LIMIT 10`,
  );
  return result.rows;
}

export type OfferRow = { id: string; title: string; message: string; starts_at: string | null; ends_at: string | null; active: boolean; created_at: string };

/** Every offer for the panel, newest first, with whether it is showing in the app right now. */
export async function listOffers() {
  const result = await pool.query<OfferRow & { running: boolean }>(
    `SELECT id, title, message, starts_at, ends_at, active, created_at,
       active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now()) AS running
     FROM promotions ORDER BY created_at DESC LIMIT 100`,
  );
  return result.rows;
}

// ─── Staff panel ──────────────────────────────────────────────────────────────

export type ActivityRow = {
  id: string; event_type: EventType; stamps_delta: number; note: string | null; created_at: string; program_id: string;
  member_code: string | null; customer_name: string | null; staff_name: string | null;
};

const activitySelect = `SELECT e.id, e.event_type, e.stamps_delta, e.note, e.created_at, e.program_id,
    CASE WHEN m.closed_at IS NULL THEN m.member_code END AS member_code,
    CASE WHEN c.id IS NULL THEN NULL ELSE c.first_name || ' ' || LEFT(c.last_name, 1) || '.' END AS customer_name,
    COALESCE(NULLIF(TRIM(s.name), ''), SPLIT_PART(s.email, '@', 1)) AS staff_name
  FROM loyalty_events e JOIN members m ON m.id = e.member_id
  LEFT JOIN customer_accounts c ON c.id = m.account_id
  LEFT JOIN staff s ON s.id = e.staff_id`;

export async function getRecentActivity(limit = 12) {
  return (await pool.query<ActivityRow>(`${activitySelect} ORDER BY e.created_at DESC LIMIT $1`, [limit])).rows;
}

export async function getDashboardData() {
  const [summary, recent, perDay, programs] = await Promise.all([
    pool.query(`WITH member_visits AS (
        SELECT m.id, m.created_at, COUNT(e.id) FILTER (WHERE e.event_type = 'purchase')::int AS visits
        FROM members m LEFT JOIN loyalty_events e ON e.member_id = m.id WHERE m.closed_at IS NULL GROUP BY m.id
      ) SELECT COUNT(*)::int AS members,
        COUNT(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS members_this_week,
        COALESCE(SUM(visits), 0)::int AS purchases,
        COUNT(*) FILTER (WHERE visits >= 2)::int AS repeat_members,
        CASE WHEN COUNT(*) = 0 THEN 0 ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE visits >= 2) / COUNT(*))::int END AS repeat_rate,
        (SELECT COUNT(*)::int FROM loyalty_events WHERE event_type = 'redemption') AS rewards,
        (SELECT COUNT(*)::int FROM loyalty_events WHERE event_type = 'redemption' AND program_id = 'coffee') AS coffee_rewards
      FROM member_visits`),
    getRecentActivity(12),
    pool.query<{ day: string; stamps: number }>(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COALESCE(SUM(e.stamps_delta), 0)::int AS stamps
       FROM generate_series(current_date - 13, current_date, interval '1 day') AS d(day)
       LEFT JOIN loyalty_events e ON e.event_type = 'purchase' AND e.created_at >= d.day AND e.created_at < d.day + interval '1 day'
       GROUP BY d.day ORDER BY d.day`,
    ),
    getPrograms(),
  ]);
  const row = summary.rows[0];
  const unitCost = REWARD_UNIT_COST_EUR !== null && Number.isFinite(REWARD_UNIT_COST_EUR) && REWARD_UNIT_COST_EUR >= 0 ? REWARD_UNIT_COST_EUR : null;
  return {
    summary: { ...row, estimated_reward_cost_eur: unitCost === null ? null : Number(row.coffee_rewards) * unitCost, reward_unit_cost_eur: unitCost },
    recent, stampsPerDay: perDay.rows, programs,
  };
}

export type CustomerFilter = "all" | "regulars" | "new" | "close" | "away";
export type CustomerListRow = {
  memberId: string; memberCode: string; name: string; email: string; marketing: boolean;
  lastVisit: string | null; createdAt: string; visits: number; programs: ProgramBalance[];
};

export async function listCustomers({ filter = "all", query = "" }: { filter?: CustomerFilter; query?: string } = {}) {
  const search = query.trim().toLowerCase();
  const result = await pool.query<{ id: string; member_code: string; first_name: string; last_name: string; email: string; marketing_opt_in: boolean; created_at: string; last_visit: string | null; visits: number }>(
    `SELECT m.id, m.member_code, c.first_name, c.last_name, c.email, m.marketing_opt_in, m.created_at,
       MAX(e.created_at) FILTER (WHERE e.event_type = 'purchase') AS last_visit,
       COUNT(e.id) FILTER (WHERE e.event_type = 'purchase')::int AS visits
     FROM members m JOIN customer_accounts c ON c.id = m.account_id
     LEFT JOIN loyalty_events e ON e.member_id = m.id
     WHERE m.closed_at IS NULL AND ($1 = '' OR LOWER(c.first_name || ' ' || c.last_name) LIKE '%' || $1 || '%' OR c.email LIKE '%' || $1 || '%')
     GROUP BY m.id, c.id ORDER BY MAX(e.created_at) DESC NULLS LAST, m.created_at DESC LIMIT 500`, [search],
  );
  const balances = await balancesFor(result.rows.map((row) => row.id));
  const now = Date.now();
  const day = 86_400_000;
  const rows: CustomerListRow[] = result.rows.map((row) => ({
    memberId: row.id, memberCode: row.member_code, name: `${row.first_name} ${row.last_name}`, email: row.email,
    marketing: row.marketing_opt_in, lastVisit: row.last_visit, createdAt: row.created_at, visits: row.visits,
    programs: balances.get(row.id) ?? [],
  }));
  const keep: Record<CustomerFilter, (row: CustomerListRow) => boolean> = {
    all: () => true,
    regulars: (row) => row.visits >= 4,
    new: (row) => now - new Date(row.createdAt).getTime() < 14 * day,
    close: (row) => row.programs.some((program) => program.progress === program.stampsRequired - 1),
    away: (row) => row.lastVisit !== null && now - new Date(row.lastVisit).getTime() > 30 * day,
  };
  return rows.filter(keep[filter]).slice(0, 200);
}

export async function getCustomerDetail(memberId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(memberId)) return null;
  const member = await loadMember("m.id = $1", memberId);
  if (!member) return null;
  const [account, history, wallet] = await Promise.all([
    pool.query<{ first_name: string; last_name: string; email: string; phone: string }>(
      "SELECT c.first_name, c.last_name, c.email, c.phone FROM customer_accounts c JOIN members m ON m.account_id = c.id WHERE m.id = $1", [memberId],
    ),
    pool.query<ActivityRow>(`${activitySelect} WHERE e.member_id = $1 ORDER BY e.created_at DESC LIMIT 100`, [memberId]),
    pool.query<{ apple: boolean }>("SELECT EXISTS (SELECT 1 FROM apple_wallet_devices WHERE pass_serial = $1) OR EXISTS (SELECT 1 FROM members WHERE id = $1 AND wallet_apple_serial IS NOT NULL) AS apple", [memberId]),
  ]);
  if (!account.rowCount) return null;
  return { member, account: account.rows[0], history: history.rows, wallet: wallet.rows[0].apple ? "Apple" : null };
}
