import { redirect } from "next/navigation";
import { getDashboardData } from "@/server/loyalty";
import { getSession } from "@/server/session";
import { StaffDashboard, type Dashboard } from "@/components/staff-dashboard";

export const runtime = "nodejs";

export default async function StaffPage() {
  if (!await getSession()) redirect("/staff/login");
  const dashboard = await getDashboardData();
  return <StaffDashboard initialDashboard={dashboard as Dashboard} />;
}
