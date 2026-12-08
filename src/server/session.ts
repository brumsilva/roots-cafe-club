import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const COOKIE_NAME = "reading-room-staff";
const CUSTOMER_COOKIE_NAME = "roots-customer";
const secret = new TextEncoder().encode(process.env.SESSION_SECRET ?? "dev-only-insecure-session-secret-change-me");

export async function createSession(staff: { id: string; email: string }) {
  if (process.env.NODE_ENV === "production" && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) throw new Error("SESSION_SECRET must contain at least 32 characters in production");
  const token = await new SignJWT({ email: staff.email })
    .setProtectedHeader({ alg: "HS256" }).setSubject(staff.id).setIssuedAt().setExpirationTime("12h").sign(secret);
  const jar = await cookies();
  jar.delete(CUSTOMER_COOKIE_NAME);
  jar.set(COOKIE_NAME, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 12 });
}

export async function getSession() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.sub || typeof payload.email !== "string") return null;
    return { id: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export async function clearSession() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function createCustomerSession(customer: { id: string; email: string }) {
  if (process.env.NODE_ENV === "production" && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) throw new Error("SESSION_SECRET must contain at least 32 characters in production");
  const token = await new SignJWT({ email: customer.email, role: "customer" })
    .setProtectedHeader({ alg: "HS256" }).setSubject(customer.id).setIssuedAt().setExpirationTime("30d").sign(secret);
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
  jar.set(CUSTOMER_COOKIE_NAME, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 30 });
}

export async function getCustomerSession() {
  const token = (await cookies()).get(CUSTOMER_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.sub || typeof payload.email !== "string" || payload.role !== "customer") return null;
    return { id: payload.sub, email: payload.email };
  } catch { return null; }
}

export async function clearCustomerSession() {
  (await cookies()).delete(CUSTOMER_COOKIE_NAME);
}
