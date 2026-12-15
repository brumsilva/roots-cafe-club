import Image from "next/image";
import Link from "next/link";
import { Mascot } from "@/components/brand";
import { SiteHeader } from "@/components/site-header";
import { getPrograms, type Program } from "@/server/loyalty";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Shown when the database can't be reached, so the page still explains the club.
const fallback: Program[] = [
  { id: "coffee", name: "Coffee", itemName: "coffee", stampsRequired: 10, reward: "1 regular coffee, free" },
  { id: "bowl", name: "Bowls", itemName: "açaí bowl", stampsRequired: 7, reward: "1 small açaí, free" },
  { id: "sandwich", name: "Sandwiches", itemName: "sandwich", stampsRequired: 6, reward: "1 small açaí, free" },
];
const plural = (name: string) => name.toLowerCase().endsWith("s") ? name.toLowerCase() : `${name.toLowerCase()}s`;
const photos: Record<string, string> = { coffee: "/brand/menu/coffee.jpg", bowl: "/brand/menu/bowl.jpg", sandwich: "/brand/menu/sandwich.jpg" };

export default async function HomePage() {
  const programs = await getPrograms().catch(() => fallback);
  const coffee = programs.find((program) => program.id === "coffee");
  const goal = coffee ? ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"][coffee.stampsRequired] ?? String(coffee.stampsRequired) : "Ten";
  return <main className="web">
    <SiteHeader>
      <Link className="brm-btn brm-btn-ghost brm-btn-md" href="/join?mode=signin">Sign in</Link>
      <Link className="brm-btn brm-btn-ghost brm-btn-md" href="/staff/login">Team</Link>
    </SiteHeader>
    <section className="duo hero">
      <div className="hero-copy">
        <h1 className="dl">{goal} coffees, the next one’s on us</h1>
        <p className="lead" style={{ maxWidth: 460 }}>Keep your card on your phone, collect a stamp with every coffee, açaí bowl or sandwich, and come back for the free one.</p>
        <Link className="brm-btn brm-btn-primary brm-btn-md" href="/join">Get my card</Link>
      </div>
      <div className="hero-art"><Mascot pose="run" height={320} /></div>
    </section>
    <section className="cols3" style={{ marginTop: 48 }}>
      <div><h2 className="tt">It lives in your wallet</h2><p className="p mu" style={{ marginTop: 6 }}>Add the card to Apple Wallet or Google Wallet, or open it on the web.</p></div>
      <div><h2 className="tt">Three cards, one code</h2><p className="p mu" style={{ marginTop: 6 }}>Coffee, bowls and sandwiches each collect their own stamps.</p></div>
      <div><h2 className="tt">You’re in charge</h2><p className="p mu" style={{ marginTop: 6 }}>Offers and reminders are off until you turn them on.</p></div>
    </section>
    <section style={{ marginTop: 48 }}>
      <h2 className="dm">What you collect</h2>
      <div className="cols3" style={{ marginTop: 24 }}>
        {programs.map((program) => <article className="collect" key={program.id}>
          {photos[program.id] ? <Image className="foto" src={photos[program.id]} alt="" width={120} height={120} /> : <span className="foto esq" style={{ width: 120, height: 120 }} />}
          <div><h3 className="tt">{program.stampsRequired} {plural(program.name)}</h3><p className="p mu">{program.reward}</p></div>
        </article>)}
      </div>
    </section>
    <p className="sm mu" style={{ marginTop: 56 }}>Roots, 30 Drury Street, Dublin. Stamps don’t expire.</p>
  </main>;
}
