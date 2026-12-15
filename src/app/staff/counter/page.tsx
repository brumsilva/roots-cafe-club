import { Counter } from "@/components/counter";
import { getRecentActivity, MANAGERS } from "@/server/loyalty";
import { requireStaffPage } from "@/server/staff-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function CounterPage() {
  const staff = await requireStaffPage();
  const latest = (await getRecentActivity(4)).map(({ id, event_type, stamps_delta, program_id, created_at, customer_name }) => ({ id, event_type, stamps_delta, program_id, created_at: new Date(created_at).toISOString(), customer_name }));
  return <Counter staffName={staff.name} canFix={MANAGERS.includes(staff.role)} initialLatest={latest} />;
}
