import { AppScreen } from "@/components/app/app-screen";
import { MenuList } from "@/components/app/menu-list";
import { requireCustomerPage } from "@/server/customer-page";

export const dynamic = "force-dynamic";

export default async function AppMenu() {
  await requireCustomerPage("/app/menu");
  return <AppScreen>
    <div><h1 className="dm">Menu</h1><p className="p mu" style={{ marginTop: 8 }}>Pick here, order at the counter.</p></div>
    <MenuList />
  </AppScreen>;
}
