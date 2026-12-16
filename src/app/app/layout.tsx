import { AppTabBar } from "@/components/app/app-tab-bar";

/** The customer app: one phone-width column, the screens scroll, the glass tab bar floats over them. */
export default function CustomerAppLayout({ children }: { children: React.ReactNode }) {
  return <div className="app-shell">
    {children}
    <AppTabBar />
  </div>;
}
