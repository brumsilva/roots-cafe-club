import { SignJWT, jwtVerify } from "jose";

export type SessionRole = "staff" | "customer";
export type SessionUser = { id: string; email: string };

const secret = new TextEncoder().encode(process.env.SESSION_SECRET ?? "dev-only-insecure-session-secret-change-me");

export async function signSessionToken(role: SessionRole, user: SessionUser, maxAgeSeconds: number) {
  if (process.env.NODE_ENV === "production" && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) throw new Error("SESSION_SECRET must contain at least 32 characters in production");
  return new SignJWT({ email: user.email, role })
    .setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime(`${maxAgeSeconds}s`).sign(secret);
}

// Staff and customer tokens share one secret, so the role claim is what keeps them apart:
// the cookie name is chosen by the client and proves nothing.
export async function verifySessionToken(role: SessionRole, token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    if (payload.role !== role || !payload.sub || typeof payload.email !== "string") return null;
    return { id: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}
