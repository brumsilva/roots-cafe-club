"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { PendingOperation } from "@/components/pending-operation";
import { QrScanner } from "@/components/qr-scanner";

type Member = { id: string; member_code: string; balance: number; rewardStamps: number };
export type Dashboard = { summary: { members: number; purchases: number; rewards: number; repeat_rate: number; estimated_reward_cost_eur: number | null }; recent: Array<{ id: string; event_type: string; stamps_delta: number; note: string; created_at: string; member_code: string; staff_email: string }> };
const confettiColors = ["#54285f", "#704579", "#e59a69", "#e8a18f", "#eee5ef", "#fffdfb"];

export function StaffDashboard({ initialDashboard }: { initialDashboard: Dashboard }) {
  const [dashboard, setDashboard] = useState<Dashboard>(initialDashboard);
  const [member, setMember] = useState<Member | null>(null);
  const [code, setCode] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const pending = useRef(new PendingOperation());

  const refreshDashboard = useCallback(async () => {
    const response = await fetch("/api/staff/dashboard", { cache: "no-store" });
    if (response.status === 401) { window.location.replace("/staff/login"); return; }
    if (response.ok) setDashboard(await response.json());
  }, []);
  async function lookup(value = code) {
    const clean = value.trim(); if (!clean) return;
    setCode(clean); setError(""); setMessage(""); setMember(null); setBusy(true);
    try {
      const response = await fetch(`/api/staff/member?code=${encodeURIComponent(clean)}`, { cache: "no-store" });
      const data = await response.json();
      if (response.status === 401) { window.location.replace("/staff/login"); return; }
      if (!response.ok) throw new Error(data.error ?? "Cartão não encontrado.");
      pending.current.settle();
      setMember(data);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível localizar o cartão."); }
    finally { setBusy(false); }
  }

  async function submitAction(endpoint: string, payload: Record<string, unknown>, success: string) {
    setBusy(true); setError(""); setMessage("");
    const body = JSON.stringify(payload);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": pending.current.keyFor(`${endpoint} ${body}`) }, body });
      const data = await response.json();
      if (response.status < 500) pending.current.settle();
      if (response.status === 401) { window.location.replace("/staff/login"); return; }
      if (!response.ok) throw new Error(data.error ?? "A operação não foi concluída.");
      setMessage(success); setConfetti(endpoint.endsWith("/purchase") && data.rewardUnlocked);
      window.setTimeout(() => setConfetti(false), 2400);
      if (member) await lookup(member.member_code);
      await refreshDashboard();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "A operação não foi concluída."); }
    finally { setBusy(false); }
  }

  async function logout() { await fetch("/api/auth/logout", { method: "POST" }); window.location.replace("/staff/login"); }

  return <main className="staff-shell">
    {confetti && <div className="confetti" aria-hidden>{Array.from({ length: 42 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: confettiColors[i % confettiColors.length], animationDelay: `${(i % 9) * 45}ms`, ["--drift" as string]: `${((i * 29) % 140) - 70}px` }} />)}</div>}
    <header className="staff-top"><div className="shell staff-top-inner"><Link className="brand" href="/"><span className="brand-mark">R</span><span>ROOTS <small style={{ color: "#827a83", fontWeight: 500 }}>· equipe</small></span></Link><button className="button button-light" style={{ padding: "9px 13px", fontSize: 11 }} onClick={logout}>Sair</button></div></header>
    <div className="shell staff-content">
      <div className="staff-heading"><div><div className="eyebrow">OPERAÇÃO DO PROGRAMA</div><h1>Bom turno.</h1></div><span className="muted">10 cafés elegíveis = 1 café padrão grátis</span></div>
      <section className="metrics">
        <div className="metric-card"><div className="metric-label">Cartões emitidos</div><div className="metric-value">{dashboard.summary.members}</div></div>
        <div className="metric-card"><div className="metric-label">Compras registadas</div><div className="metric-value">{dashboard.summary.purchases}</div></div>
        <div className="metric-card"><div className="metric-label">Clientes recorrentes</div><div className="metric-value">{dashboard.summary.repeat_rate}%</div></div>
        <div className="metric-card"><div className="metric-label">Recompensas resgatadas</div><div className="metric-value">{dashboard.summary.rewards}</div><small className="metric-foot">{dashboard.summary.estimated_reward_cost_eur === null ? "Defina o custo unitário para estimar" : `Custo estimado €${dashboard.summary.estimated_reward_cost_eur.toFixed(2)}`}</small></div>
      </section>
      <div className="staff-columns">
        <section className="surface">
          <h2>Registrar café</h2><p className="muted">Escaneie o QR do cartão depois de confirmar a compra.</p>
          <QrScanner onScan={(value) => { setCode(value); void lookup(value); }} />
          <form onSubmit={(event) => { event.preventDefault(); void lookup(); }}>
            <label className="form-label" htmlFor="member-code">Código do cartão</label>
            <div style={{ display: "flex", gap: 8 }}><input id="member-code" className="input" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Escaneie ou digite o código"/><button className="button button-primary" style={{ padding: "10px 14px" }} disabled={busy}>Buscar</button></div>
          </form>
          {error && <p className="error" role="alert">{error}</p>}{message && <p className="notice" role="status" style={{ marginTop: 12 }}>{message}</p>}
          {member && <div className="member-result">
            <div className="member-result-top"><div><span className="metric-label">Saldo do cartão</span><div className="member-balance">{member.balance} selos</div></div>{member.balance >= member.rewardStamps && <span aria-label="Recompensa disponível">☕ ✓</span>}</div>
            <div className="quantity-row"><label className="form-label" htmlFor="quantity">Cafés elegíveis comprados</label><input className="input quantity-input" id="quantity" type="number" min={1} max={20} value={quantity} onChange={(event) => setQuantity(Math.max(1, Number(event.target.value)))} /></div>
            <div className="result-actions"><button className="button button-primary" disabled={busy} onClick={() => void submitAction("/api/staff/purchase", { code: member.member_code, quantity }, "Café(s) registrado(s)!")}>Adicionar selo(s)</button>{member.balance >= member.rewardStamps && <button className="button button-secondary" disabled={busy} onClick={() => void submitAction("/api/staff/redeem", { code: member.member_code }, "Café grátis resgatado.")}>Resgatar café grátis</button>}</div>
            <details style={{ marginTop: 8 }}><summary className="adjust-link">Corrigir saldo com justificativa</summary><AdjustmentForm onSubmit={(delta, note) => submitAction("/api/staff/adjust", { code: member.member_code, delta, note }, "Ajuste registrado no histórico.")} busy={busy} /></details>
          </div>}
        </section>
        <section className="surface">
          <h2>Atividade recente</h2><p className="muted">Últimos selos e recompensas registrados.</p>
          <div className="event-list">{dashboard.recent.length ? dashboard.recent.map((event) => <div className="event-row" key={event.id}><div><b>{event.event_type === "purchase" ? "Café registrado" : event.event_type === "redemption" ? "Recompensa resgatada" : "Ajuste de saldo"}</b><small>{event.member_code.slice(0, 8)}… · {new Date(event.created_at).toLocaleString("pt-IE", { dateStyle: "short", timeStyle: "short" })}</small></div><span className={`event-amount ${event.stamps_delta < 0 ? "negative" : ""}`}>{event.stamps_delta > 0 ? "+" : ""}{event.stamps_delta}</span></div>) : <div className="notice" style={{ marginTop: 15 }}>Ainda não há atividade. Registre o primeiro café para começar.</div>}</div>
        </section>
      </div>
      <p className="fine-print" style={{ textAlign: "center", marginTop: 23 }}>Cada ação fica registrada com funcionário, horário e quantidade. Ajustes exigem uma justificativa.</p>
    </div>
  </main>;
}

function AdjustmentForm({ onSubmit, busy }: { onSubmit: (delta: number, note: string) => void; busy: boolean }) {
  const [delta, setDelta] = useState(-1);
  const [note, setNote] = useState("");
  return <div style={{ paddingTop: 10 }}><div style={{ display: "flex", gap: 8 }}><select className="input" value={delta} onChange={(event) => setDelta(Number(event.target.value))}><option value={-1}>Remover 1 selo</option><option value={1}>Adicionar 1 selo</option></select><input className="input" placeholder="Motivo do ajuste" value={note} onChange={(event) => setNote(event.target.value)} /></div><button className="button button-light" style={{ marginTop: 8, width: "100%" }} disabled={busy || note.trim().length < 3} onClick={() => onSubmit(delta, note.trim())}>Salvar ajuste</button></div>;
}
