import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getActiveStaff, type StaffRole, type StaffUser } from "@/server/loyalty";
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

/** The signed-in staff member, read again from the database so role changes apply at once. */
export async function getSession(): Promise<StaffUser | null> {
  const staff = await readSession("staff", COOKIE_NAME);
  return staff ? getActiveStaff(staff.id) : null;
}

/** For staff API routes: the staff member, or the response to send when they may not continue. */
export async function requireStaff(roles?: StaffRole[]): Promise<{ staff: StaffUser; denied?: never } | { staff?: never; denied: NextResponse }> {
  const staff = await getSession();
  if (!staff) return { denied: NextResponse.json({ error: "Signed out. Sign in again." }, { status: 401 }) };
  if (roles && !roles.includes(staff.role)) return { denied: NextResponse.json({ error: "Only a manager can do this.", role: staff.role }, { status: 403 }) };
  return { staff };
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
