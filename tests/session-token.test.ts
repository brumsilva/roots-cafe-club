import assert from "node:assert/strict";
import { test } from "node:test";
import { SignJWT } from "jose";

process.env.SESSION_SECRET = "test-only-session-secret-0123456789-abcdef";
const secret = new TextEncoder().encode(process.env.SESSION_SECRET);
const loadTokens = () => import("@/server/session-token");
const user = { id: "11111111-1111-4111-8111-111111111111", email: "pessoa@example.test" };

test("each role accepts its own token", async () => {
  const { signSessionToken, verifySessionToken } = await loadTokens();
  assert.deepEqual(await verifySessionToken("staff", await signSessionToken("staff", user, 60)), user);
  assert.deepEqual(await verifySessionToken("customer", await signSessionToken("customer", user, 60)), user);
});

test("a customer token is never a staff session, nor the reverse", async () => {
  const { signSessionToken, verifySessionToken } = await loadTokens();
  assert.equal(await verifySessionToken("staff", await signSessionToken("customer", user, 60)), null);
  assert.equal(await verifySessionToken("customer", await signSessionToken("staff", user, 60)), null);
});

test("a token without a role is rejected", async () => {
  const { verifySessionToken } = await loadTokens();
  const legacy = await new SignJWT({ email: user.email }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime("1h").sign(secret);
  assert.equal(await verifySessionToken("staff", legacy), null);
  assert.equal(await verifySessionToken("customer", legacy), null);
});

test("expired, forged and malformed tokens are rejected", async () => {
  const { signSessionToken, verifySessionToken } = await loadTokens();
  const forged = await new SignJWT({ email: user.email, role: "staff" }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setExpirationTime("1h").sign(new TextEncoder().encode("another-secret-0123456789-0123456789-ab"));
  assert.equal(await verifySessionToken("staff", await signSessionToken("staff", user, -60)), null);
  assert.equal(await verifySessionToken("staff", forged), null);
  assert.equal(await verifySessionToken("staff", "abc"), null);
});
