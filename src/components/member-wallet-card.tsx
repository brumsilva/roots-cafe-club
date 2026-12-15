"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";

type Promotion = { id: string; title: string; message: string };
type CardData = { id: string; member_code: string; balance: number; rewardStamps: number };

export function MemberWalletCard({ code }: { code: string }) {
  const [member, setMember] = useState<CardData | null>(null);
  const [wallets, setWallets] = useState({ apple: false, google: false });
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([fetch(`/api/members/${encodeURIComponent(code)}`).then((r) => r.json()), fetch("/api/wallet/status").then((r) => r.json())])
      .then(([data, available]) => { if (data.error) setError(data.error); else setMember(data); setWallets(available); })
      .catch(() => setError("Não foi possível carregar seu cartão."));
    // Promotions are extra content: the card still works without them.
    fetch("/api/customer/promotions").then((r) => r.ok ? r.json() : { promotions: [] }).then((data) => setPromotions(data.promotions)).catch(() => undefined);
  }, [code]);
  async function addGoogle() {
    if (!member) return;
    const response = await fetch("/api/wallet/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: member.id }) });
    const data = await response.json();
    if (response.ok) window.location.assign(data.url); else setError(data.error);
  }
  if (error) return <section className="panel"><h1>Cartão indisponível</h1><p className="error">{error}</p><Link className="button button-primary" href="/join">Criar cartão</Link></section>;
  if (!member) return <div className="loading">Abrindo seu cartão…</div>;
  const ready = member.balance >= member.rewardStamps;
  const progress = ready ? 10 : member.balance;
  return <section className="card-page">
    <Link className="brand" href="/" style={{ marginBottom: 23 }}><span className="brand-mark">R</span><span>ROOTS <span style={{ fontWeight: 500, letterSpacing: 0 }}>· clube do café</span></span></Link>
    <div className="wallet-card">
      <div className="wallet-card-head"><span>ROOTS · CAFÉ CLUB</span><span style={{ fontSize: 15, fontWeight: 800 }}>R</span></div>
      <h2>Seu ritual favorito.</h2><p>Um selo por café elegível.</p>
      <div className="card-progress">{Array.from({ length: 10 }, (_, i) => <span className={`card-stamp ${i < progress ? "filled" : ""}`} key={i}>{i < progress ? "✦" : "·"}</span>)}</div>
      <div className="card-footer"><span>{ready ? "RECOMPENSA DISPONÍVEL" : "CAFÉS ATÉ O PRÓXIMO GRÁTIS"}</span><b>{ready ? "✓" : `${progress} / ${member.rewardStamps}`}</b></div>
    </div>
    <div className="qr-wrap"><Image src={`/api/members/${encodeURIComponent(code)}/qr`} alt="QR do cartão de fidelidade" width={84} height={84} unoptimized/><div><b>Mostre no caixa</b>O funcionário escaneia este código depois da compra.</div></div>
    {promotions.length > 0 && <section className="promotions" aria-label="Promoções">{promotions.map((promotion) => <div className="promotion" key={promotion.id}><b>{promotion.title}</b>{promotion.message}</div>)}</section>}
    <div className="panel-actions">
      {wallets.apple && <a className="button button-primary" href={`/api/wallet/apple/${member.id}`}>Adicionar ao Apple Wallet</a>}
      {wallets.google && <button className="button button-secondary" onClick={addGoogle}>Adicionar ao Google Wallet</button>}
    </div>
    {!wallets.apple && !wallets.google && <div className="notice">As carteiras digitais ainda não estão configuradas. Apple Wallet pode ser ativada com certificado próprio ou um provedor hospedado. Este cartão e seu QR já podem ser usados no caixa.</div>}
    <p className="fine-print">A cada {member.rewardStamps} cafés elegíveis, um café padrão. Bebidas premium e extras não fazem parte da recompensa.</p>
  </section>;
}
