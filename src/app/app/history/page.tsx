import Link from "next/link";
import { AppScreen } from "@/components/app/app-screen";
import { itemWord } from "@/components/app/copy";
import { Icon, Mascot } from "@/components/brand";
import { requireCustomerPage } from "@/server/customer-page";
import { getMemberHistory } from "@/server/loyalty";

export const dynamic = "force-dynamic";

const TZ = process.env.CAFE_TIME_ZONE ?? "Europe/Dublin";

/** History (Atividade board): every stamp, reward and fix on this card, newest first. */
export default async function AppHistory() {
  const profile = await requireCustomerPage("/app/history");
  const rows = await getMemberHistory(profile.member.id, 60);
  const programs = profile.member.programs;
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-IE", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IE", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  return <AppScreen>
    <Link className="back" href="/app/card" transitionTypes={["nav-back"]}><span className="ib"><Icon name="back" /></span>Card</Link>
    <h1 className="dm">History</h1>
    {rows.length === 0
      ? <div className="brm-empty"><Mascot pose="zen" height={110} /><h2 className="brm-empty-title">Nothing yet</h2><p className="p mu">Your stamps show up here the moment the team adds them.</p></div>
      : <section>{rows.map((row) => {
        const program = programs.find((item) => item.id === row.program_id);
        const noun = program ? itemWord(program, Math.abs(row.stamps_delta)) : "stamps";
        const title = row.event_type === "redemption" ? `Free ${program ? itemWord(program, 1) : "reward"}`
          : row.event_type === "adjustment" ? `${row.stamps_delta > 0 ? "+" : ""}${row.stamps_delta} ${noun}, corrected`
          : `+${row.stamps_delta} ${noun}`;
        return <div className="li" key={row.id}>
          <span className="ib" aria-hidden style={{ background: row.event_type === "redemption" ? "var(--peach)" : "var(--surface-raised)" }}><Icon name={row.event_type === "redemption" ? "gift" : row.event_type === "adjustment" ? "settings" : "plus"} /></span>
          <div style={{ flex: 1, minWidth: 0 }}><p className="st">{title}</p><p className="sm mu">{day(row.created_at)}{row.staff_first_name ? `, with ${row.staff_first_name}` : ""}</p></div>
          <span className="sm num mu">{time(row.created_at)}</span>
        </div>;
      })}</section>}
  </AppScreen>;
}
