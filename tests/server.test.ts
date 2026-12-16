import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import type { Pool } from "pg";
import { createTestDatabase } from "./support";

process.env.STAFF_EMAIL = "equipe@example.test";
process.env.STAFF_PASSWORD = "senha-da-equipe";
for (const name of Object.keys(process.env)) if (/^(APPLE|GOOGLE|PASSENTRY)_/.test(name)) delete process.env[name];
process.env.PASSENTRY_API_KEY = "test-key";
process.env.PASSENTRY_TEMPLATE_ID = "test-template";

let pool: Pool;
let drop: () => Promise<void>;
let loyalty: typeof import("@/server/loyalty");
let effects: typeof import("@/server/stamp-effects");
let limits: typeof import("@/server/rate-limit");
let staffId: string;
let customers = 0;

const realFetch = globalThis.fetch;

before(async () => {
  ({ pool, drop } = await createTestDatabase());
  loyalty = await import("@/server/loyalty");
  effects = await import("@/server/stamp-effects");
  limits = await import("@/server/rate-limit");
  staffId = (await loyalty.verifyStaff("equipe@example.test", "senha-da-equipe"))!.id;
});
after(async () => { globalThis.fetch = realFetch; await drop?.(); });

async function newCustomer() {
  customers += 1;
  return loyalty.registerCustomer({ firstName: "Ana", lastName: "Teste", email: `ana${customers}@example.test`, phone: `+35385000${1000 + customers}`, password: "senha-da-ana", locationOptIn: false });
}
const balanceOf = async (code: string) => (await loyalty.getMemberByCode(code))!.balance;

test("passwords are checked for staff and customers", async () => {
  await newCustomer();
  assert.equal(await loyalty.verifyStaff("equipe@example.test", "errada"), null);
  assert.ok(await loyalty.verifyCustomer("ANA1@example.test", "senha-da-ana"));
  assert.equal(await loyalty.verifyCustomer("ana1@example.test", "errada"), null);
});

test("repeating a purchase with the same key records it once", async () => {
  const { code } = await newCustomer();
  const key = randomUUID();
  const results = await Promise.all(Array.from({ length: 5 }, () => loyalty.addPurchase(code, staffId, 3, key)));
  assert.equal(results.filter((result) => result.inserted).length, 1);
  assert.equal(await balanceOf(code), 3);
});

test("repeating an adjustment with the same key records it once", async () => {
  const { code } = await newCustomer();
  const key = randomUUID();
  await loyalty.adjustBalance(code, staffId, 2, "correção", key);
  await loyalty.adjustBalance(code, staffId, 2, "correção", key);
  assert.equal(await balanceOf(code), 2);
});

test("a key cannot be reused for another operation or card", async () => {
  const [first, second] = [await newCustomer(), await newCustomer()];
  const key = randomUUID();
  await loyalty.addPurchase(first.code, staffId, 3, key);
  await assert.rejects(loyalty.addPurchase(first.code, staffId, 4, key), /IDEMPOTENCY_CONFLICT/);
  await assert.rejects(loyalty.addPurchase(second.code, staffId, 3, key), /IDEMPOTENCY_CONFLICT/);
  assert.equal(await balanceOf(second.code), 0);
});

test("simultaneous purchases all count and one reward is redeemed only once", async () => {
  const { code } = await newCustomer();
  await Promise.all(Array.from({ length: 10 }, () => loyalty.addPurchase(code, staffId, 1, randomUUID())));
  assert.equal(await balanceOf(code), 10);
  const results = await Promise.allSettled([1, 2, 3].map(() => loyalty.redeemReward(code, staffId, randomUUID())));
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(await balanceOf(code), 0);
});

test("an adjustment cannot make the balance negative", async () => {
  const { code } = await newCustomer();
  await loyalty.addPurchase(code, staffId, 1, randomUUID());
  await assert.rejects(loyalty.adjustBalance(code, staffId, -2, "correção"), /NEGATIVE_BALANCE/);
  assert.equal((await loyalty.adjustBalance(code, staffId, -1, "correção")).balance, 0);
});

test("deactivated staff lose access", async () => {
  assert.equal(await loyalty.isActiveStaff(staffId), true);
  await pool.query("UPDATE staff SET active = FALSE WHERE id = $1", [staffId]);
  assert.equal(await loyalty.isActiveStaff(staffId), false);
  await pool.query("UPDATE staff SET active = TRUE WHERE id = $1", [staffId]);
});

test("customers see only promotions that are active now", async () => {
  await pool.query(`INSERT INTO promotions (title, message, active, starts_at, ends_at) VALUES
    ('agora', 'm', TRUE, NULL, NULL), ('desligada', 'm', FALSE, NULL, NULL),
    ('futura', 'm', TRUE, now() + interval '1 day', NULL), ('encerrada', 'm', TRUE, NULL, now() - interval '1 day')`);
  assert.deepEqual((await loyalty.getActivePromotions()).map((promotion) => promotion.title), ["agora"]);
});

test("login attempts are blocked after the limit and released on success", async () => {
  const request = new Request("http://localhost", { headers: { "x-forwarded-for": "203.0.113.7" } });
  for (let i = 0; i < 10; i += 1) assert.equal((await limits.limitLogin(request, "staff", "alvo@example.test")).blocked, null);
  const { blocked, succeeded } = await limits.limitLogin(request, "staff", "ALVO@example.test");
  assert.equal(blocked?.status, 429);
  assert.ok(Number(blocked?.headers.get("retry-after")) > 0);
  assert.equal((await limits.limitLogin(request, "staff", "outra@example.test")).blocked, null);
  await succeeded();
  assert.equal((await limits.limitLogin(request, "staff", "alvo@example.test")).blocked, null);
});

test("changing the address does not escape the account limit", async () => {
  let blockedAt = 0;
  for (let i = 1; i <= 60 && !blockedAt; i += 1) {
    const request = new Request("http://localhost", { headers: { "x-forwarded-for": `198.51.100.${i}` } });
    if ((await limits.limitLogin(request, "customer", "alvo2@example.test")).blocked) blockedAt = i;
  }
  assert.equal(blockedAt, 51);
});

test("failed wallet updates stay queued and later send the current balance", async () => {
  await pool.query("DELETE FROM wallet_sync_queue");
  const { code, memberId } = await newCustomer();
  await pool.query("UPDATE members SET wallet_apple_serial = 'pass-1' WHERE id = $1", [memberId]);
  const sent: string[] = [];
  let online = false;
  globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
    if (!online) throw new Error("provider offline");
    sent.push(JSON.parse(String(init.body)).pass.stamp_field.value);
    return Response.json({});
  }) as typeof fetch;
  const queued = async () => (await pool.query("SELECT attempts, next_attempt_at > now() AS waiting FROM wallet_sync_queue")).rows;

  await loyalty.addPurchase(code, staffId, 2, randomUUID());
  await effects.processWalletQueue();
  assert.deepEqual(await queued(), [{ attempts: 1, waiting: true }]);

  online = true;
  await loyalty.addPurchase(code, staffId, 3, randomUUID());
  await effects.processWalletQueue();
  assert.deepEqual(sent, ["5"]);
  assert.deepEqual(await queued(), []);
});

test("stamps added during a wallet update are sent before the job ends", async () => {
  const { code, memberId } = await newCustomer();
  await pool.query("UPDATE members SET wallet_apple_serial = 'pass-2' WHERE id = $1", [memberId]);
  const sent: string[] = [];
  globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)).pass.stamp_field.value);
    if (sent.length === 1) {
      await loyalty.addPurchase(code, staffId, 1, randomUUID());
      await effects.processWalletQueue();
    }
    return Response.json({});
  }) as typeof fetch;
  await loyalty.addPurchase(code, staffId, 1, randomUUID());
  await effects.processWalletQueue();
  assert.deepEqual(sent, ["1", "2"]);
  assert.equal((await pool.query("SELECT 1 FROM wallet_sync_queue")).rowCount, 0);
});

test("each card keeps its own balance and one sale can stamp several", async () => {
  const { code } = await newCustomer();
  const result = await loyalty.addPurchase(code, staffId, { coffee: 2, bowl: 1, sandwich: 3 }, randomUUID());
  const byId = Object.fromEntries(result.programs.map((program) => [program.id, program.balance]));
  assert.deepEqual(byId, { coffee: 2, bowl: 1, sandwich: 3 });
  const member = (await loyalty.getMemberByCode(code))!;
  assert.equal(member.balance, 2);
  assert.deepEqual(member.programs.map((program) => [program.id, program.stampsRequired]), [["coffee", 10], ["bowl", 7], ["sandwich", 6]]);
});

test("a retried sale with several cards is recorded once", async () => {
  const { code } = await newCustomer();
  const key = randomUUID();
  await Promise.all([1, 2, 3].map(() => loyalty.addPurchase(code, staffId, { coffee: 1, bowl: 2 }, key)));
  const member = (await loyalty.getMemberByCode(code))!;
  assert.deepEqual(member.programs.map((program) => program.balance), [1, 2, 0]);
});

test("stamps past the goal roll on to the next card", async () => {
  const { code } = await newCustomer();
  await loyalty.addPurchase(code, staffId, { coffee: 12 }, randomUUID());
  const coffee = (await loyalty.getMemberByCode(code))!.programs[0];
  assert.deepEqual([coffee.ready, coffee.progress], [1, 2]);
  const redeemed = await loyalty.redeemReward(code, staffId, randomUUID());
  assert.equal(redeemed.balance, 2);
  assert.equal(redeemed.programs[0].redeemed, 1);
});

test("each card has its own goal for a reward", async () => {
  const { code } = await newCustomer();
  await loyalty.addPurchase(code, staffId, { bowl: 6 }, randomUUID());
  await assert.rejects(loyalty.redeemReward(code, staffId, randomUUID(), "bowl"), /REWARD_NOT_AVAILABLE/);
  await loyalty.addPurchase(code, staffId, { bowl: 1 }, randomUUID());
  const result = await loyalty.redeemReward(code, staffId, randomUUID(), "bowl");
  assert.equal(result.programs.find((program) => program.id === "bowl")!.balance, 0);
  await assert.rejects(loyalty.addPurchase(code, staffId, { tea: 1 }, randomUUID()), /UNKNOWN_PROGRAM/);
});

test("a fix applies to the chosen card and never goes below zero", async () => {
  const { code } = await newCustomer();
  await loyalty.addPurchase(code, staffId, { sandwich: 1 }, randomUUID());
  await assert.rejects(loyalty.adjustBalance(code, staffId, -1, "fix", randomUUID(), "coffee"), /NEGATIVE_BALANCE/);
  const result = await loyalty.adjustBalance(code, staffId, -1, "fix", randomUUID(), "sandwich");
  assert.equal(result.programs.find((program) => program.id === "sandwich")!.balance, 0);
});

test("staff roles are read from the database at every request", async () => {
  assert.equal((await loyalty.getActiveStaff(staffId))!.role, "owner");
  const barista = await pool.query<{ id: string }>("INSERT INTO staff (email, password_hash, name) VALUES ('ana@example.test', 'x:y', 'Ana C.') RETURNING id");
  const ana = (await loyalty.getActiveStaff(barista.rows[0].id))!;
  assert.deepEqual([ana.role, ana.name], ["barista", "Ana C."]);
  assert.equal(loyalty.MANAGERS.includes(ana.role), false);
  await pool.query("UPDATE staff SET role = 'manager' WHERE id = $1", [ana.id]);
  assert.equal((await loyalty.getActiveStaff(ana.id))!.role, "manager");
});

test("news and offers is a separate choice, off unless asked for", async () => {
  const { code } = await newCustomer();
  assert.equal((await loyalty.getMemberByCode(code))!.marketing_opt_in, false);
  customers += 1;
  const opted = await loyalty.registerCustomer({ firstName: "Bia", lastName: "Teste", email: `bia${customers}@example.test`, phone: `+35385000${1000 + customers}`, password: "senha-da-bia", locationOptIn: false, marketingOptIn: true });
  assert.equal((await loyalty.getMemberByCode(opted.code))!.marketing_opt_in, true);
});

test("customers can edit their details and the pass follows the location choice", async () => {
  await pool.query("DELETE FROM wallet_sync_queue");
  const { customerId, memberId } = await newCustomer();
  await loyalty.updateCustomer(customerId, { firstName: "Ana", lastName: "Nova", gender: null, phone: "+353850009999", marketingOptIn: true, locationOptIn: true });
  const profile = (await loyalty.getCustomerProfile(customerId))!;
  assert.deepEqual([profile.last_name, profile.phone, profile.member.marketing_opt_in, profile.member.location_opt_in], ["Nova", "+353850009999", true, true]);
  assert.equal((await pool.query("SELECT 1 FROM wallet_sync_queue WHERE member_id = $1", [memberId])).rowCount, 1);
});

test("the data copy holds the account, the cards and the full history", async () => {
  const { customerId, code } = await newCustomer();
  await loyalty.addPurchase(code, staffId, { coffee: 1, bowl: 1 }, randomUUID());
  const data = (await loyalty.exportCustomerData(customerId))!;
  assert.equal(data.account.firstName, "Ana");
  assert.equal(data.cards.length, 3);
  assert.deepEqual(data.history.map((row) => row.card).sort(), ["bowl", "coffee"]);
});

test("deleting an account needs the password and closes the card for good", async () => {
  const { customerId, code, memberId } = await newCustomer();
  await loyalty.addPurchase(code, staffId, 3, randomUUID());
  await assert.rejects(loyalty.deleteCustomer(customerId, "errada"), /WRONG_PASSWORD/);
  await loyalty.deleteCustomer(customerId, "senha-da-ana");
  assert.equal(await loyalty.getMemberByCode(code), null);
  assert.equal(await loyalty.getMemberById(memberId), null);
  assert.equal(await loyalty.getCustomerProfile(customerId), null);
  await assert.rejects(loyalty.addPurchase(code, staffId, 1, randomUUID()), /MEMBER_NOT_FOUND/);
  const left = await pool.query("SELECT account_id, closed_at IS NOT NULL AS closed FROM members WHERE id = $1", [memberId]);
  assert.deepEqual(left.rows[0], { account_id: null, closed: true });
  // The ledger is never rewritten; the rows stay, without a name.
  assert.equal((await pool.query("SELECT 1 FROM loyalty_events WHERE member_id = $1", [memberId])).rowCount, 1);
});

test("the customer list finds people one stamp away", async () => {
  const { code } = await newCustomer();
  await loyalty.addPurchase(code, staffId, { sandwich: 5 }, randomUUID());
  const close = await loyalty.listCustomers({ filter: "close" });
  assert.ok(close.some((row) => row.memberCode === code));
  const found = await loyalty.listCustomers({ query: `ana${customers}@` });
  assert.deepEqual(found.map((row) => row.memberCode), [code]);
  const detail = (await loyalty.getCustomerDetail(found[0].memberId))!;
  assert.equal(detail.history[0].program_id, "sandwich");
  assert.equal(detail.history[0].staff_name, "equipe");
});

test("the overview counts stamps for each of the last 14 days", async () => {
  const dashboard = await loyalty.getDashboardData();
  assert.equal(dashboard.stampsPerDay.length, 14);
  assert.ok(dashboard.stampsPerDay.at(-1)!.stamps > 0);
  assert.equal(dashboard.programs.length, 3);
});

test("a customer's history lists their own card, newest first, with the server's first name only", async () => {
  const { code, memberId } = await newCustomer();
  const other = await newCustomer();
  await pool.query("UPDATE staff SET name = 'Ana Barista' WHERE id = $1", [staffId]);
  await loyalty.addPurchase(code, staffId, { coffee: 2 }, randomUUID());
  await loyalty.addPurchase(other.code, staffId, 1, randomUUID());
  await loyalty.addPurchase(code, staffId, { bowl: 1 }, randomUUID());
  const rows = await loyalty.getMemberHistory(memberId);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((row) => [row.program_id, row.stamps_delta]), [["bowl", 1], ["coffee", 2]]);
  assert.equal(rows[0].staff_first_name, "Ana");
  assert.ok(!("email" in rows[0]));
});

test("changing a password needs the current one, and only the new one works after", async () => {
  const { customerId, email } = await newCustomer().then(async (created) => ({ ...created, email: (await loyalty.getCustomerProfile(created.customerId))!.email }));
  await assert.rejects(loyalty.changeCustomerPassword(customerId, "errada", "nova-senha-123"), /WRONG_PASSWORD/);
  assert.ok(await loyalty.verifyCustomer(email, "senha-da-ana"));
  await loyalty.changeCustomerPassword(customerId, "senha-da-ana", "nova-senha-123");
  assert.equal(await loyalty.verifyCustomer(email, "senha-da-ana"), null);
  assert.ok(await loyalty.verifyCustomer(email, "nova-senha-123"));
});

test("the offers list says which offers are showing in the app right now", async () => {
  const hour = 3_600_000;
  const insert = (title: string, active: boolean, starts: number | null, ends: number | null) => pool.query(
    "INSERT INTO promotions (title, message, active, starts_at, ends_at) VALUES ($1, 'm', $2, $3, $4)",
    [title, active, starts === null ? null : new Date(Date.now() + starts), ends === null ? null : new Date(Date.now() + ends)]);
  await insert("running-now", true, -hour, hour);
  await insert("paused-now", false, -hour, hour);
  await insert("starts-later", true, hour, 2 * hour);
  const offers = await loyalty.listOffers();
  const running = (title: string) => offers.find((offer) => offer.title === title)?.running;
  assert.equal(running("running-now"), true);
  assert.equal(running("paused-now"), false);
  assert.equal(running("starts-later"), false);
});
