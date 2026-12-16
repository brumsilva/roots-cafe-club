import { redirect } from "next/navigation";
import { getCustomerProfile } from "@/server/loyalty";
import { getCustomerSession } from "@/server/session";

/** For the customer app's pages: the signed-in customer's profile, or off to sign in and back. */
export async function requireCustomerPage(returnTo = "/app") {
  const session = await getCustomerSession();
  const profile = session ? await getCustomerProfile(session.id) : null;
  if (!profile) redirect(`/join?mode=signin&next=${encodeURIComponent(returnTo)}`);
  return profile;
}
