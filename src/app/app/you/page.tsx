import Link from "next/link";
import { AppScreen } from "@/components/app/app-screen";
import { CustomerSignOut, Preferences } from "@/components/app/preferences";
import { Icon } from "@/components/brand";
import { requireCustomerPage } from "@/server/customer-page";

export const dynamic = "force-dynamic";

/** You (Perfil board): who you are, what we may send you, and your account. */
export default async function AppYou() {
  const profile = await requireCustomerPage("/app/you");
  return <AppScreen>
    <div><h1 className="dm">{profile.first_name} {profile.last_name}</h1><p className="p mu" style={{ marginTop: 8 }}>{profile.email}</p></div>
    <Preferences
      details={{ firstName: profile.first_name, lastName: profile.last_name, gender: profile.gender, phone: profile.phone }}
      initial={{ marketingOptIn: profile.member.marketing_opt_in, locationOptIn: profile.member.location_opt_in }} />
    <section>
      <h2 className="tt">Account</h2>
      <Link className="lin foco" href="/account?from=app" transitionTypes={["nav-forward"]}><span className="st" style={{ flex: 1 }}>Name, contact and password</span><Icon name="chevron" /></Link>
      <Link className="lin foco" href="/account?from=app#your-data" transitionTypes={["nav-forward"]}><span className="st" style={{ flex: 1 }}>Your data</span><Icon name="chevron" /></Link>
    </section>
    <CustomerSignOut />
  </AppScreen>;
}
