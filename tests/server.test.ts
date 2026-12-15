import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import type { Pool } from "pg";
import { createTestDatabase } from "./support";

process.env.REWARD_STAMPS = "10";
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
