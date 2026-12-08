"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Card = { id: string; code: string; cardUrl: string };
type MemberProfile = { id: string; member_code: string };

export default function JoinPage() {
  const [card, setCard] = useState<Card | null>(null);
  const [wallets, setWallets] = useState({ apple: false, google: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [locationOptIn, setLocationOptIn] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    fetch("/api/customer/me").then(async (response) => {
      if (!response.ok) return;
      const profile = await response.json() as { member: MemberProfile };
      setCard({ id: profile.member.id, code: profile.member.member_code, cardUrl: `/card/${profile.member.member_code}` });
    }).catch(() => undefined);
    fetch("/api/wallet/status").then((response) => response.json()).then(setWallets).catch(() => undefined);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const url = registering ? "/api/customer/auth/register" : "/api/customer/auth/login";
      const body = registering
        ? { firstName, lastName, gender: gender || undefined, email, phone, password, locationOptIn }
        : { email, password };
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Tente novamente em instantes.");
      const profileResponse = await fetch("/api/customer/me");
      const profile = await profileResponse.json() as { member: MemberProfile; error?: string };
      if (!profileResponse.ok) throw new Error(profile.error ?? "Não foi possível abrir sua conta.");
      setCard({ id: profile.member.id, code: profile.member.member_code, cardUrl: `/card/${profile.member.member_code}` });
      const available = await fetch("/api/wallet/status").then((r) => r.json());
      setWallets(available);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível entrar."); }
    finally { setBusy(false); }
  }

  async function addGoogle() {
    if (!card) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/wallet/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: card.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível adicionar o cartão.");
      window.location.assign(data.url);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível adicionar o cartão."); setBusy(false); }
  }

  return <main className="page-center">
    <section className="panel">
      <Link className="brand" href="/"><span className="brand-mark">R</span><span>ROOTS <span style={{ fontWeight: 500, letterSpacing: 0 }}>· clube do café</span></span></Link>
      {!card ? <>
        <div className="eyebrow" style={{ marginTop: 35 }}>ROOTS · UM CARTÃO, DEZ CAFÉS</div>
        <h1>{registering ? "Comece o seu clube." : "Entre no clube Roots."}</h1>
        <p className="muted">A cada dez cafés elegíveis, um café padrão é por nossa conta. Sua conta protege o cartão e vincula seus selos a você.</p>
        <form onSubmit={submit}>
          <div className="panel-actions" style={{ marginBottom: 16 }}>
            <button type="button" className={`button ${registering ? "button-light" : "button-secondary"}`} onClick={() => { setRegistering(false); setError(""); }}>Entrar</button>
            <button type="button" className={`button ${registering ? "button-secondary" : "button-light"}`} onClick={() => { setRegistering(true); setError(""); }}>Criar conta</button>
          </div>
          {registering && <>
            <label className="form-label" htmlFor="firstName">Nome</label><input className="input" id="firstName" autoComplete="given-name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            <label className="form-label" htmlFor="lastName">Sobrenome</label><input className="input" id="lastName" autoComplete="family-name" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
            <label className="form-label" htmlFor="gender">Gênero <span className="muted">(opcional)</span></label>
            <select className="input" id="gender" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">Não informar</option><option value="female">Feminino</option><option value="male">Masculino</option><option value="non_binary">Não binário</option><option value="prefer_not_to_say">Prefiro não responder</option><option value="self_described">Outro</option>
            </select>
          </>}
          <label className="form-label" htmlFor="email">E-mail</label><input className="input" id="email" autoComplete="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {registering && <>
            <label className="form-label" htmlFor="phone">Telefone</label><input className="input" id="phone" autoComplete="tel" type="tel" required placeholder="08… ou +353…" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </>}
          <label className="form-label" htmlFor="password">{registering ? "Crie uma senha (mínimo 8 caracteres)" : "Senha"}</label><input className="input" id="password" autoComplete={registering ? "new-password" : "current-password"} type="password" minLength={registering ? 8 : 1} required value={password} onChange={(e) => setPassword(e.target.value)} />
          {registering && <>
            <label className="consent-row"><input type="checkbox" checked={locationOptIn} onChange={(event) => setLocationOptIn(event.target.checked)} /><span><b>Quero lembretes opcionais quando estiver perto do café.</b><small>A Wallet pode sugerir o cartão; a Roots não recebe sua localização.</small></span></label>
            <p className="fine-print">Usamos seus dados para proteger a conta e vincular o cartão. Gênero é opcional. Não usamos esses dados para campanhas sem uma escolha separada.</p>
          </>}
          {error && <p className="error" role="alert">{error}</p>}
          <div className="panel-actions"><button className="button button-primary" disabled={busy}>{busy ? "A validar…" : registering ? "Criar conta e cartão" : "Entrar"}</button></div>
        </form>
      </> : <>
        <div className="eyebrow" style={{ marginTop: 35 }}>SEU CARTÃO ESTÁ PRONTO</div>
        <h1>Bem-vindo ao clube.</h1><p className="muted">Seu saldo está vinculado à sua conta. Adicione o cartão à carteira do celular.</p>
        <div className="panel-actions">
          {wallets.apple ? <a className="button button-primary" href={`/api/wallet/apple/${card.id}`}>Adicionar ao Apple Wallet <span>↗</span></a> : <button className="button button-secondary" disabled>Apple Wallet · configuração pendente</button>}
          {wallets.google ? <button className="button button-secondary" onClick={addGoogle} disabled={busy}>Adicionar ao Google Wallet <span>↗</span></button> : <button className="button button-secondary" disabled>Google Wallet · configuração pendente</button>}
          <Link className="button button-light" href={card.cardUrl}>Abrir cartão digital</Link>
        </div>
        {error && <p className="error">{error}</p>}
      </>}
    </section>
  </main>;
}
