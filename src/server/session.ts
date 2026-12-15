import { cookies } from "next/headers";
import { isActiveStaff } from "@/server/loyalty";
import { signSessionToken, verifySessionToken, type SessionRole, type SessionUser } from "@/server/session-token";

const COOKIE_NAME = "reading-room-staff";
const CUSTOMER_COOKIE_NAME = "roots-customer";
const STAFF_MAX_AGE = 60 * 60 * 12;
const CUSTOMER_MAX_AGE = 60 * 60 * 24 * 30;

async function startSession(role: SessionRole, user: SessionUser, cookieName: string, otherCookieName: string, maxAge: number) {
  const token = await signSessionToken(role, user, maxAge);
  const jar = await cookies();
  jar.delete(otherCookieName);
  jar.set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge });
}

async function readSession(role: SessionRole, cookieName: string) {
  const token = (await cookies()).get(cookieName)?.value;
  return token ? verifySessionToken(role, token) : null;
}

export async function createSession(staff: SessionUser) {
  await startSession("staff", staff, COOKIE_NAME, CUSTOMER_COOKIE_NAME, STAFF_MAX_AGE);
}

export async function getSession() {
  const staff = await readSession("staff", COOKIE_NAME);
  return staff && await isActiveStaff(staff.id) ? staff : null;
}

export async function clearSession() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function createCustomerSession(customer: SessionUser) {
  await startSession("customer", customer, CUSTOMER_COOKIE_NAME, COOKIE_NAME, CUSTOMER_MAX_AGE);
}

export async function getCustomerSession() {
  return readSession("customer", CUSTOMER_COOKIE_NAME);
}

export async function clearCustomerSession() {
  (await cookies()).delete(CUSTOMER_COOKIE_NAME);
}
