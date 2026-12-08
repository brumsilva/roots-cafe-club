"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function StaffLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível entrar.");
      router.replace("/staff");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível entrar."); setBusy(false); }
  }
  return <main className="page-center"><section className="panel">
    <Link className="brand" href="/"><span className="brand-mark">R</span><span>ROOTS <span style={{ fontWeight: 500, letterSpacing: 0 }}>· clube do café</span></span></Link>
    <div className="eyebrow" style={{ marginTop: 35 }}>PAINEL DA CAFETERIA</div><h1>Olá, equipe.</h1><p className="muted">Entre para registrar cafés, resgatar recompensas e acompanhar o clube.</p>
    <form onSubmit={submit}>
      <label className="form-label" htmlFor="email">E-mail de trabalho</label><input className="input" id="email" autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
      <label className="form-label" htmlFor="password">Senha</label><input className="input" id="password" autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="panel-actions"><button className="button button-primary" disabled={busy}>{busy ? "Entrando…" : "Entrar no painel"}</button></div>
    </form>
    <p className="fine-print">O acesso é privado. Fale com o responsável pela cafeteria se precisar das credenciais.</p>
  </section></main>;
}
