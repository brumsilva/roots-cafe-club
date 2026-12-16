"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/brand";

const TABS: Array<{ href: string; label: string; icon: IconName }> = [
  { href: "/app", label: "Home", icon: "home" },
  { href: "/app/menu", label: "Menu", icon: "cup" },
  { href: "/app/card", label: "Card", icon: "qr" },
  { href: "/app/rewards", label: "Rewards", icon: "gift" },
  { href: "/app/you", label: "You", icon: "customer" },
];

/** The customer app's tab bar (NavCliente board), floating as an iPhone-style glass capsule. */
export function AppTabBar() {
  const pathname = usePathname();
  const active = (href: string) => href === "/app" ? pathname === "/app" : pathname.startsWith(href);
  return <nav className="glass-bar" aria-label="Main">
    {TABS.map((tab) => <Link key={tab.href} href={tab.href} transitionTypes={["tab"]} className={`tab foco${active(tab.href) ? " on" : ""}`} aria-current={active(tab.href) ? "page" : undefined}>
      <span className="pp"><Icon name={tab.icon} size={24} /></span>{tab.label}
    </Link>)}
  </nav>;
}
