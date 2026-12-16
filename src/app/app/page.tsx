import Image from "next/image";
import Link from "next/link";
import { AppScreen } from "@/components/app/app-screen";
import { cardSentence } from "@/components/app/copy";
import { InstallHint } from "@/components/app/install-hint";
import { OfflineBanner } from "@/components/app/offline-banner";
import { StampWatch } from "@/components/app/stamp-watch";
import { Meter, Stamp } from "@/components/brand";
import { MENU, euro } from "@/content/menu";
import { requireCustomerPage } from "@/server/customer-page";
import { getActivePromotions } from "@/server/loyalty";

export const dynamic = "force-dynamic";

/** Home (Main board): the coffee card up front, the other two cards, what's on, and the counter. */
export default async function AppHome() {
  const [profile, promotions] = await Promise.all([requireCustomerPage("/app"), getActivePromotions().catch(() => [])]);
  const [main, ...others] = profile.member.programs;
  const counter = [MENU.find((item) => item.program === "bowl"), MENU.find((item) => item.program === "coffee")].filter((item) => item !== undefined);
  return <AppScreen style={{ gap: 22 }}>
    <OfflineBanner loadedAt={new Date().toISOString()} />
    <StampWatch programs={profile.member.programs} />
    <InstallHint />
    {/* The design row is 44px tall (it holds the bell); notifications come later, the rhythm stays. */}
    <div style={{ minHeight: 44, display: "flex", alignItems: "center" }}><h1 className="dm">Hi, {profile.first_name}</h1></div>
    {main && <section className="berry-panel" aria-label={`${main.name} card`}>
      <div className="row-between"><h2 className="st">{main.name} club</h2><span className="sm num">{main.progress} of {main.stampsRequired}</span></div>
      <div className="stamp-grid" role="img" aria-label={`${main.progress} of ${main.stampsRequired} stamps`}>
        {Array.from({ length: main.stampsRequired }, (_, i) => <Stamp key={i} index={i} filled={i < main.progress} number={i + 1} />)}
      </div>
      <div className="row-between" style={{ alignItems: "center", gap: 12 }}>
        <p className="p" style={{ textWrap: "balance" }}>{cardSentence(main)}</p>
        <Link href="/app/card" transitionTypes={["tab"]} className="brm-btn brm-btn-secondary brm-btn-md lk" style={{ flex: "none" }}>Show my QR</Link>
      </div>
    </section>}
    {others.length > 0 && <div className="two-up">
      {others.map((program) => <Link key={program.id} href="/app/rewards" transitionTypes={["tab"]} className="card foco card-link">
        <span className="row-between" style={{ gap: 8 }}><span className="st">{program.name}</span><span className="sm num">{program.progress}/{program.stampsRequired}</span></span>
        <Meter value={program.progress} max={program.stampsRequired} label={`${program.progress} of ${program.stampsRequired}`} />
        {program.ready > 0 && <span className="sm"><b>{program.ready} ready</b></span>}
      </Link>)}
    </div>}
    {promotions.length > 0 && <section className="stack-12">
      <h2 className="tt">On now</h2>
      <div className="h-scroll">
        {promotions.map((promotion: { id: string; title: string; message: string }, i: number) => <article key={promotion.id} className="promo" style={{ background: i % 2 ? "var(--blush)" : "var(--peach)" }}>
          <h3 className="st">{promotion.title}</h3><p className="sm" style={{ marginTop: 6 }}>{promotion.message}</p>
        </article>)}
      </div>
    </section>}
    <section>
      <div className="row-between" style={{ alignItems: "center" }}><h2 className="tt">At the counter</h2>
        <Link href="/app/menu" transitionTypes={["tab"]} className="brm-btn brm-btn-ghost brm-btn-sm lk" style={{ minHeight: 44, marginRight: -16 }}>See the menu</Link></div>
      <div className="two-up" style={{ marginTop: 4 }}>
        {counter.map((item) => <div key={item.id}>
          <Image className="foto" src={item.image} alt={item.alt} width={175} height={150} style={{ width: "100%", height: 150 }} />
          <p className="st" style={{ marginTop: 8 }}>{item.name}</p>
          <p className="sm num mu">{euro(item.priceEur)}{item.program === "coffee" ? ", 1 stamp" : ""}</p>
        </div>)}
      </div>
    </section>
  </AppScreen>;
}
