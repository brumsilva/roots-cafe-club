import Link from "next/link";
import { Mascot } from "@/components/brand";
import { describe, greeting, timeOnly, today } from "@/components/activity";
import { StaffMenu } from "@/components/staff-menu";
import { getDashboardData } from "@/server/loyalty";
import { requireManagerPage } from "@/server/staff-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const staff = await requireManagerPage();
  const { summary, stampsPerDay, recent } = await getDashboardData();
  const peak = Math.max(1, ...stampsPerDay.map((day) => day.stamps));
  const todayStamps = stampsPerDay.at(-1)?.stamps ?? 0;
  const empty = summary.purchases === 0;
  const euro = (value: number) => `€${value.toFixed(2)}`;

  return <div className="pag">
    <StaffMenu staff={staff} current="overview" />
    <main className="cont">
      <div className="topo">
        <div><h1 className="dm">{greeting(staff.name)}</h1><p className="p mu" style={{ marginTop: 8 }}>{today()}.</p></div>
        <Link className="brm-btn brm-btn-secondary brm-btn-md" href="/staff/counter">Open the counter</Link>
      </div>
      <section className="stats" aria-label="The club in numbers">
        <div className="card stat"><b className="num">{summary.members}</b><span className="st">Cards issued</span><span className="sm mu">{summary.members_this_week} this week</span></div>
        <div className="card stat"><b className="num">{summary.repeat_rate}%</b><span className="st">Customers who return</span><span className="sm mu">2 purchases or more</span></div>
        <div className="card stat"><b className="num">{summary.rewards}</b><span className="st">Rewards redeemed</span><span className="sm mu">Since the start</span></div>
        <div className="card stat"><b className="num">{summary.estimated_reward_cost_eur === null ? "—" : euro(summary.estimated_reward_cost_eur)}</b><span className="st">Cost of free coffees</span>
          <span className="sm mu">{summary.reward_unit_cost_eur === null ? "Set REWARD_UNIT_COST_EUR to see it" : `${euro(summary.reward_unit_cost_eur)} per regular coffee`}</span></div>
      </section>
      {empty ? <div className="card brm-empty" style={{ maxWidth: "none" }}>
        <Mascot pose="zen" height={120} />
        <h2 className="brm-empty-title">No stamps yet</h2>
        <p className="p mu">Numbers show up here after the first sale at the counter.</p>
        <Link className="brm-btn brm-btn-primary brm-btn-md" href="/staff/counter" style={{ marginTop: 16 }}>Open the counter</Link>
      </div> : <div className="duo" style={{ alignItems: "stretch" }}>
        <section style={{ flex: "3 1 480px", display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 className="tt">Stamps per day</h2>
          <div className="card" style={{ padding: 20 }}>
            <p style={{ margin: "0 0 20px" }}><b className="tt num">{todayStamps} stamps</b> <span className="mu">today, so far</span></p>
            <div className="chart" role="img" aria-label={`Stamps per day over the last two weeks: ${stampsPerDay.map((day) => day.stamps).join(", ")}`}>
              {stampsPerDay.map((day) => <div className="bar" key={day.day} title={`${day.day}: ${day.stamps}`}><span style={{ height: `${Math.round(100 * day.stamps / peak)}%` }} /></div>)}
            </div>
            <div className="chart-days" aria-hidden>{stampsPerDay.map((day) => <span key={day.day}>{Number(day.day.slice(8))}</span>)}</div>
          </div>
        </section>
        <section style={{ flex: "2 1 320px", display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 className="tt">Latest at the counter</h2>
          <div className="card" style={{ padding: "4px 20px" }}>
            {recent.slice(0, 8).map((row) => <div className="li" key={row.id}>
              <div style={{ flex: 1, minWidth: 0 }}><p className="st">{row.customer_name ?? "Closed card"}</p><p className="sm mu">{describe(row)} · {row.staff_name ?? "—"}</p></div>
              <span className="sm mu num">{timeOnly(row.created_at)}</span>
            </div>)}
          </div>
        </section>
      </div>}
    </main>
  </div>;
}
