import { AppScreen } from "@/components/app/app-screen";
import { itemWord, stampsToGo } from "@/components/app/copy";
import { Icon, Mascot, Meter } from "@/components/brand";
import { requireCustomerPage } from "@/server/customer-page";
import { getMemberHistory } from "@/server/loyalty";

export const dynamic = "force-dynamic";

const TZ = process.env.CAFE_TIME_ZONE ?? "Europe/Dublin";

/** Rewards (Prêmios board): how close each card is, how it works, and the rewards already enjoyed. */
export default async function AppRewards() {
  const profile = await requireCustomerPage("/app/rewards");
  const programs = profile.member.programs;
  const enjoyed = (await getMemberHistory(profile.member.id, 100)).filter((row) => row.event_type === "redemption").slice(0, 10);
  const readyCard = programs.find((program) => program.ready > 0);
  // The hero speaks about the card closest to its reward.
  const closest = [...programs].sort((a, b) => stampsToGo(a) / a.stampsRequired - stampsToGo(b) / b.stampsRequired)[0];
  const left = closest ? stampsToGo(closest) : 0;
  return <AppScreen style={{ paddingTop: 0, gap: 24 }}>
    <section className="rewards-hero">
      {readyCard
        ? <><h1 className="dl">Reward ready</h1><p className="p" style={{ marginTop: 12, maxWidth: 180 }}>{readyCard.reward}. Ask at the counter.</p></>
        : closest && <><h1 className="dl">{left} {itemWord(closest, left)}<br />to go</h1><p className="p" style={{ marginTop: 12, maxWidth: 160 }}>Then {closest.reward.replace(/, free$/, "").replace(/^1 /, "a ")} is on us.</p></>}
      <div className="rewards-hero-art"><Mascot pose="run" height={150} className="bob" /></div>
    </section>
    <section className="stack-12">
      <h2 className="tt">Your cards</h2>
      {programs.map((program) => <article key={program.id} className="card stack-10">
        <div className="row-between" style={{ alignItems: "flex-start" }}><h3 className="st">{program.name}</h3><span className="num sm">{program.progress} of {program.stampsRequired}</span></div>
        <Meter value={program.progress} max={program.stampsRequired} label={`${program.progress} of ${program.stampsRequired}`} />
        <p className="sm mu">{program.ready > 0 ? <b style={{ color: "var(--ink)" }}>{program.ready} ready: {program.reward}</b> : program.reward}</p>
      </article>)}
    </section>
    <section>
      <h2 className="tt">How it works</h2>
      <div className="li"><p className="p">Pay for your order, then show your QR.</p></div>
      <div className="li"><p className="p">The team adds one stamp per coffee, bowl or sandwich.</p></div>
      <div className="li"><p className="p">When a card is full, ask for your reward: a coffee from the coffee card, a small açaí from the other two. Extra stamps start the next card.</p></div>
    </section>
    {enjoyed.length > 0 && <section>
      <h2 className="tt">Already enjoyed</h2>
      {enjoyed.map((row) => {
        const program = programs.find((item) => item.id === row.program_id);
        const day = new Date(row.created_at).toLocaleDateString("en-IE", { day: "numeric", month: "long", timeZone: TZ });
        return <div className="li" key={row.id}><span className="ib" aria-hidden style={{ background: "var(--peach)" }}><Icon name="gift" /></span>
          <div style={{ flex: 1 }}><p className="st">Free {program ? itemWord(program, 1) : "reward"}</p><p className="sm mu">{day}{row.staff_first_name ? `, with ${row.staff_first_name}` : ""}</p></div></div>;
      })}
    </section>}
    <p className="sm mu">Stamps don’t expire. Any coffee earns one. Extras on a free coffee are paid separately.</p>
  </AppScreen>;
}
