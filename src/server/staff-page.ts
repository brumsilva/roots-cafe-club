import { redirect } from "next/navigation";
import { MANAGERS } from "@/server/loyalty";
import { getSession } from "@/server/session";

/** For panel pages: signed-out staff go to sign in, baristas go to the counter. */
export async function requireManagerPage() {
  const staff = await getSession();
  if (!staff) redirect("/staff/login");
  if (!MANAGERS.includes(staff.role)) redirect("/staff/counter");
  return staff;
}

export async function requireStaffPage() {
  const staff = await getSession();
  if (!staff) redirect("/staff/login");
  return staff;
}
