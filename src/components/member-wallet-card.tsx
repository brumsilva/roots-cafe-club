"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Mascot, Meter, Stamp } from "@/components/brand";
import { SiteHeader } from "@/components/site-header";
import { WalletButtons } from "@/components/wallet-buttons";

type Promotion = { id: string; title: string; message: string };
type Program = { id: string; name: string; reward: string; stampsRequired: number; balance: number; ready: number; progress: number };
type CardData = { id: string; member_code: string; first_name: string | null; programs: Program[] };

export function MemberWalletCard({ code }: { code: string }) {
  const [member, setMember] = useState<CardData | null>(null);
  const [wallets, setWallets] = useState({ apple: false, google: false });
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetch(`/api/members/${encodeURIComponent(code)}`).then((r) => r.json()), fetch("/api/wallet/status").then((r) => r.json())])
      .then(([data, available]) => { if (data.error) setError(data.error); else setMember(data); setWallets(available); })
      .catch(() => setError("No connection. Your card will show up when you’re back online."));
    // Offers are extra content: the card still works without them.
    fetch("/api/customer/promotions").then((r) => r.ok ? r.json() : { promotions: [] }).then((data) => setPromotions(data.promotions)).catch(() => undefined);
  }, [code]);

  async function signOut() {
    await fetch("/api/customer/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.replace("/");
  }

  const header = <SiteHeader>
    {member && <Link className="brm-btn brm-btn-ghost brm-btn-md" href="/account">Your details</Link>}
    <button type="button" className="brm-btn brm-btn-ghost brm-btn-md" onClick={signOut}>Sign out</button>
  </SiteHeader>;

  if (error) return <main className="web">{header}
    <div className="brm-empty"><Mascot pose="zen" height={120} /><h1 className="brm-empty-title">Card unavailable</h1><p className="p mu">{error}</p>
      <Link className="brm-btn brm-btn-primary brm-btn-md" href="/join?mode=signin" style={{ marginTop: 16 }}>Sign in</Link></div>
  </main>;

  if (!member) return <main className="web" aria-busy="true">{header}
    <div className="duo" style={{ gap: 48, paddingTop: 24 }}>
      <div className="esq" style={{ flex: "1 1 400px", maxWidth: 480, height: 520, borderRadius: 28 }} />
      <div style={{ flex: "1 1 400px", display: "flex", flexDirection: "column", gap: 16 }}><div className="esq" style={{ height: 40, width: 220 }} /><div className="esq" style={{ height: 110 }} /><div className="esq" style={{ height: 110 }} /></div>
    </div>
    <p className="sr-only" role="status">Opening your card…</p>
  </main>;

  const [main, ...others] = member.programs;
  return <main className="web">{header}
    <div className="duo" style={{ gap: 48, paddingTop: 24 }}>
      <section className="berry-card" aria-label={`${main.name} card`}>
        <div className="qr-box">
          <Image src={`/api/members/${encodeURIComponent(code)}/qr`} alt="Your card’s QR code" width={220} height={220} unoptimized priority />
          <p className="sm">Pay first, then show this code.</p>
        </div>
        <div className="topo"><h1 className="st">{main.name} club</h1><span className="sm num">{main.ready > 0 ? `${main.ready} ready · ${main.progress} of ${main.stampsRequired}` : `${main.progress} of ${main.stampsRequired}`}</span></div>
        <div className="stamps" role="img" aria-label={`${main.progress} of ${main.stampsRequired} stamps`}>
          {Array.from({ length: main.stampsRequired }, (_, i) => <Stamp key={i} filled={i < main.progress} number={i + 1} />)}
        </div>
        {main.ready > 0 && <p className="nota st">{main.reward}. Ask at the counter.</p>}
      </section>
      <div style={{ flex: "1 1 400px", display: "flex", flexDirection: "column", gap: 28 }}>
        <h2 className="dm">{member.first_name ? `Hi, ${member.first_name}` : "Your card"}</h2>
        <div className="field-stack" style={{ gap: 12 }}>
          {others.map((program) => <div className="card field-stack" style={{ gap: 10 }} key={program.id}>
            <div className="topo"><h3 className="st">{program.name}</h3><span className="sm num">{program.progress} of {program.stampsRequired}</span></div>
            <Meter value={program.progress} max={program.stampsRequired} label={`${program.progress} of ${program.stampsRequired}`} />
            <p className="sm mu">{program.ready > 0 ? <b style={{ color: "var(--ink)" }}>{program.ready} ready: {program.reward}</b> : program.reward}</p>
          </div>)}
        </div>
        {promotions.map((promotion) => <article className="nota" key={promotion.id}><h3 className="st">{promotion.title}</h3><p className="p">{promotion.message}</p></article>)}
        <WalletButtons memberId={member.id} wallets={wallets} />
        <p className="sm mu">No app needed. This page always shows your latest stamps.</p>
      </div>
    </div>
  </main>;
}
