import Link from "next/link";
import { Icon, Wordmark, type IconName } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";
import type { StaffUser } from "@/server/loyalty";

// Only the screens that exist. Loyalty rules, notifications, products, stock, team,
// activity and settings come with their modules (see docs/design-roadmap.md).
const items: Array<{ href: string; label: string; icon: IconName; key: string }> = [
  { href: "/staff", label: "Overview", icon: "overview", key: "overview" },
  { href: "/staff/customers", label: "Customers", icon: "customer", key: "customers" },
  { href: "/staff/offers", label: "Offers", icon: "tag", key: "offers" },
  { href: "/staff/counter", label: "Counter", icon: "scan", key: "counter" },
];
const roleName = { owner: "Owner", manager: "Manager", barista: "Barista" } as const;

export function StaffMenu({ staff, current }: { staff: StaffUser; current: string }) {
  const initials = staff.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return <aside className="menu">
    <div><Link className="home-link" href="/staff"><Wordmark size={40} /></Link><p className="sm mu" style={{ marginTop: 6 }}>{process.env.CAFE_LOCATION_NAME ?? "Drury Street"}</p></div>
    <nav aria-label="Panel" className="glass-nav">
      {items.map((item) => <Link key={item.key} className="mi" href={item.href} aria-current={item.key === current ? "page" : undefined}><Icon name={item.icon} />{item.label}</Link>)}
    </nav>
    <div className="who">
      <span className="av" aria-hidden>{initials}</span>
      <div style={{ flex: 1, minWidth: 0 }}><p className="st" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{staff.name}</p><p className="sm mu">{roleName[staff.role]}</p></div>
      <SignOutButton />
    </div>
  </aside>;
}
