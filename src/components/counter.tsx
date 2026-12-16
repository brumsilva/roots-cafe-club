"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { Icon } from "@/components/brand";
import { describe, timeOnly } from "@/components/activity";
import { PendingOperation } from "@/components/pending-operation";
import { QrScanner } from "@/components/qr-scanner";

type Program = { id: string; name: string; itemName: string; reward: string; stampsRequired: number; balance: number; ready: number; progress: number; previousBalance?: number };
type Member = { id: string; member_code: string; first_name: string | null; last_initial: string | null; created_at: string; programs: Program[] };
export type Latest = { id: string; event_type: "purchase" | "redemption" | "adjustment"; stamps_delta: number; program_id: string; created_at: string; customer_name: string | null };
type Done = { title: string; sentence: string; celebrate: boolean };
type Screen = "scan" | "confirm" | "fix";

const confettiColors = ["#653870", "#f4c19d", "#e79473", "#f4c6ce", "#fffaf0"];
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const cardStatus = (program: Program) => program.ready > 0
  ? `${program.ready} ready, ${program.progress} of ${program.stampsRequired} on the next card`
  : `${program.progress} of ${program.stampsRequired} stamps`;

async function readJson(response: Response) {
  return response.json().catch(() => ({})) as Promise<Record<string, unknown> & { error?: string }>;
}

export function Counter({ staffName, canFix, initialLatest }: { staffName: string; canFix: boolean; initialLatest: Latest[] }) {
  const [screen, setScreen] = useState<Screen>("scan");
  const [code, setCode] = useState("");
  const [member, setMember] = useState<Member | null>(null);
  const [items, setItems] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [latest, setLatest] = useState<Latest[]>(initialLatest);
  const pending = useRef(new PendingOperation());

  const signedOut = () => window.location.replace("/staff/login");
  const refreshLatest = useCallback(async () => {
    const response = await fetch("/api/staff/dashboard", { cache: "no-store" }).catch(() => null);
    if (response?.status === 401) { signedOut(); return; }
    if (response?.ok) setLatest(((await response.json()) as { recent: Latest[] }).recent.slice(0, 4));
  }, []);

  async function lookup(value = code) {
    const clean = value.trim();
    if (!clean) return;
    setCode(clean); setError(""); setBusy(true);
    try {
      const response = await fetch(`/api/staff/member?code=${encodeURIComponent(clean)}`, { cache: "no-store" });
      const data = await readJson(response);
      if (response.status === 401) { signedOut(); return; }
      if (!response.ok) { setError(data.error ?? "No card with that code. Check it and scan again."); return; }
      pending.current.settle();
      const found = data as unknown as Member;
      setMember(found); setItems(Object.fromEntries(found.programs.map((program, i) => [program.id, i === 0 ? 1 : 0])));
      setDone(null); setFailed(false); setScreen("confirm");
    } catch { setError("No connection. Check the internet and try again."); }
    finally { setBusy(false); }
  }

  async function send(endpoint: string, payload: Record<string, unknown>) {
    setBusy(true); setError(""); setFailed(false);
    const body = JSON.stringify(payload);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": pending.current.keyFor(`${endpoint} ${body}`) }, body });
      const data = await readJson(response);
      // Below 500 the outcome is known, so the next tap is a new operation with a new key.
      if (response.status < 500) pending.current.settle();
      if (response.status === 401) { signedOut(); return null; }
      if (response.status >= 500) { setFailed(true); return null; }
      if (!response.ok) { setError(data.error ?? "That didn’t work."); return null; }
      return data as { programs: Program[] };
    } catch { setFailed(true); return null; }
    finally { setBusy(false); }
  }

  function finish(programs: Program[], result: Done) {
    if (member) setMember({ ...member, programs });
    setDone(result); void refreshLatest();
    if (result.celebrate) window.setTimeout(() => setDone((current) => current && { ...current, celebrate: false }), 2400);
  }

  async function addStamps() {
    if (!member) return;
    const data = await send("/api/staff/purchase", { code: member.member_code, items });
    if (!data) return;
    const total = Object.values(items).reduce((sum, n) => sum + n, 0);
    const filled = data.programs.filter((program) => (items[program.id] ?? 0) > 0 && Math.floor((program.previousBalance ?? 0) / program.stampsRequired) < program.ready);
    const name = member.first_name ?? "They";
    finish(data.programs, {
      title: `+${plural(total, "stamp")}`,
      sentence: filled.length
        ? `${name} just filled ${filled.length === 1 ? `the ${filled[0].itemName} card` : "a card"}. They can redeem now or keep it for later.`
        : data.programs.filter((program) => items[program.id]).map((program) => `${program.name}: ${cardStatus(program)}`).join(". ") + ".",
      celebrate: filled.length > 0,
    });
  }

  async function redeem(program: Program) {
    if (!member) return;
    const data = await send("/api/staff/redeem", { code: member.member_code, program: program.id });
    if (!data) return;
    const after = data.programs.find((candidate) => candidate.id === program.id)!;
    finish(data.programs, {
      title: program.id === "coffee" ? "Free coffee!" : "Free small açaí!",
      sentence: `${program.id === "coffee" ? "Make a regular coffee." : "Make a small açaí."} ${plural(after.balance, `${program.itemName} stamp`)} left on the card.`,
      celebrate: false,
    });
  }

  function nextCustomer() {
    setMember(null); setCode(""); setDone(null); setFailed(false); setError(""); setScreen("scan");
    pending.current.settle();
  }

  if (screen === "fix" && member) return <FixScreen member={member} canFix={canFix} send={send} busy={busy} error={error}
    onBack={() => { setError(""); setScreen("confirm"); }}
    onSaved={(programs, sentence) => { finish(programs, { title: "Balance fixed", sentence, celebrate: false }); setScreen("confirm"); }} />;

  if (screen === "confirm" && member) {
    const total = Object.values(items).reduce((sum, n) => sum + n, 0);
    const readyCards = member.programs.filter((program) => program.ready > 0);
    const name = member.first_name ? `${member.first_name}${member.last_initial ? ` ${member.last_initial}` : ""}` : "Card without a name";
    return <main className="counter">
      {done?.celebrate && <Confetti />}
      <div className="counter-body">
        <button type="button" className="back" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={nextCustomer}><span className="ib"><Icon name="back" /></span>Scan</button>
        <div><h1 className="dm">{name}</h1><p className="p mu" style={{ marginTop: 6 }}>Member since {new Date(member.created_at).toLocaleDateString("en-IE", { month: "long", year: "numeric" })}</p></div>
        {done ? <div className="done" role="status">
          <h2 className="dl" style={{ fontSize: 48 }}>{done.title}</h2>
          <p className="lead">{done.sentence}</p>
        </div> : null}
        {readyCards.map((program) => <div className="ready-row" key={program.id}>
          <div><p className="st">{program.id === "coffee" ? "Free coffee" : "Free small açaí"}</p><p className="sm">From the {program.itemName} card{program.ready > 1 ? `, ${program.ready} ready` : ""}</p></div>
          <button type="button" className="brm-btn brm-btn-secondary brm-btn-sm" disabled={busy} onClick={() => void redeem(program)}>Redeem</button>
        </div>)}
        {!done && <section className="field-stack" style={{ gap: 0 }} aria-labelledby="what">
          <h2 className="tt" id="what" style={{ marginBottom: 8 }}>What did they get?</h2>
          {member.programs.map((program) => <div className="li" key={program.id}>
            <div style={{ flex: 1, minWidth: 0 }}><p className="st">{program.id === "bowl" ? "Açaí bowl" : program.id === "sandwich" ? "Sandwich" : program.name}</p><p className="sm mu">{cardStatus(program)}</p></div>
            <div className="stepper">
              <button type="button" className="ib" aria-label={`One less ${program.itemName}`} disabled={!items[program.id] || busy} onClick={() => setItems({ ...items, [program.id]: Math.max(0, (items[program.id] ?? 0) - 1) })}><Icon name="minus" /></button>
              <output aria-live="polite" className="num">{items[program.id] ?? 0}</output>
              <button type="button" className="ib" aria-label={`One more ${program.itemName}`} disabled={total >= 20 || busy} onClick={() => setItems({ ...items, [program.id]: (items[program.id] ?? 0) + 1 })}><Icon name="plus" /></button>
            </div>
          </div>)}
        </section>}
        <button type="button" className="brm-btn brm-btn-ghost brm-btn-sm" style={{ alignSelf: "flex-start", paddingLeft: 0 }} onClick={() => { setError(""); setScreen("fix"); }}>Fix the balance</button>
        {error && <p className="aviso sm" role="alert">{error}</p>}
      </div>
      <div className="counter-foot">
        {done ? <>
          <button type="button" className="brm-btn brm-btn-primary brm-btn-md cheio" onClick={nextCustomer} autoFocus>Next customer</button>
          <p className="sm mu">Made a mistake? A manager can fix the balance, with a reason.</p>
        </> : <>
          {failed ? <p className="aviso sm" role="alert">No answer from the server. Try again: it won’t count twice.</p> : <p className="sm mu">Confirm only after payment.</p>}
          <button type="button" className="brm-btn brm-btn-primary brm-btn-md cheio" disabled={busy || total === 0} onClick={() => void addStamps()}>
            {busy ? "Adding…" : failed ? "Try again" : total === 0 ? "Pick an item" : `Add ${plural(total, "stamp")}`}
          </button>
        </>}
      </div>
    </main>;
  }

  return <div className="counter-page-dark"><main className="counter dark">
    <div className="counter-body">
      <div className="topo"><h1 className="dm">Scan</h1><span className="sm">{staffName}</span></div>
      <QrScanner onScan={(value) => void lookup(value)} />
      <form className="field-stack" style={{ gap: 8 }} onSubmit={(event) => { event.preventDefault(); void lookup(); }}>
        <label className="campo" htmlFor="member-code">Or type the code</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input id="member-code" className="inp" placeholder="e.g. 7kQ2vX9p" autoComplete="off" autoCapitalize="off" spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? "code-error" : undefined} />
          <button className="brm-btn brm-btn-md btn-light" disabled={busy || !code.trim()}>{busy ? "…" : "Find"}</button>
        </div>
        {error && <p id="code-error" className="sm" role="alert" style={{ color: "var(--blush)", fontWeight: 700 }}>{error}</p>}
      </form>
      {latest.length > 0 && <section aria-labelledby="latest"><h2 className="st" id="latest" style={{ marginBottom: 4 }}>Latest</h2>
        {latest.map((row) => <div className="latest-row" key={row.id}><span>{row.customer_name ?? "Closed card"}</span><span>{describe(row)}, {timeOnly(row.created_at)}</span></div>)}
      </section>}
    </div>
    <nav className="glass-bar glass-dark" aria-label="Counter">
      <span className="tab on" aria-current="page"><span className="pp"><Icon name="scan" /></span>Scan</span>
      {canFix && <Link className="tab" href="/staff"><span className="pp"><Icon name="overview" /></span>Panel</Link>}
      <button type="button" className="tab" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined); signedOut(); }}><span className="pp"><Icon name="signOut" /></span>Sign out</button>
    </nav>
  </main></div>;
}

function FixScreen({ member, canFix, send, busy, error, onBack, onSaved }: {
  member: Member; canFix: boolean; busy: boolean; error: string;
  send: (endpoint: string, payload: Record<string, unknown>) => Promise<{ programs: Program[] } | null>;
  onBack: () => void; onSaved: (programs: Program[], sentence: string) => void;
}) {
  const [programId, setProgramId] = useState(member.programs[0]?.id ?? "coffee");
  const [delta, setDelta] = useState(1);
  const [note, setNote] = useState("");
  const program = member.programs.find((candidate) => candidate.id === programId)!;
  const next = program.balance + delta;
  const step = (by: number) => setDelta((current) => current + by === 0 ? current + 2 * by : current + by);
  const name = member.first_name ? `${member.first_name}${member.last_initial ? ` ${member.last_initial}` : ""}` : "This card";

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const data = await send("/api/staff/adjust", { code: member.member_code, program: programId, delta, note: note.trim() });
    if (data) onSaved(data.programs, `${program.name}: from ${program.balance} to ${next}. Saved with your name and the reason.`);
  }

  return <main className="counter">
    <form className="counter-body" onSubmit={save}>
      <button type="button" className="back" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={onBack}><span className="ib"><Icon name="back" /></span>{name}</button>
      <div><h1 className="dm">Fix the balance</h1><p className="p mu" style={{ marginTop: 6 }}>Goes into the history with your name.</p></div>
      {!canFix ? <>
        <p className="aviso">Only a manager can change a balance.</p>
        <button type="button" className="brm-btn brm-btn-secondary brm-btn-md cheio" onClick={onBack}>Back to the card</button>
      </> : <>
        <div className="field-stack" style={{ gap: 8 }}>
          <p className="st">Which card</p>
          <div className="ch" role="group" aria-label="Which card">
            {member.programs.map((candidate) => <button type="button" key={candidate.id} className={`brm-chip ${candidate.id === programId ? "is-selected" : ""}`} aria-pressed={candidate.id === programId} onClick={() => { setProgramId(candidate.id); setDelta(1); }}>{candidate.id === programId && <span className="brm-chip-tick" aria-hidden>✓</span>}{candidate.name}</button>)}
          </div>
        </div>
        <div className="card delta">
          <button type="button" className="ib" aria-label="One less" onClick={() => step(-1)} disabled={delta <= -20}><Icon name="minus" /></button>
          <div style={{ textAlign: "center" }}><b className="num" aria-live="polite">{delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`}</b><p className="sm mu num" style={{ marginTop: 8 }}>From {program.balance} to {next}</p></div>
          <button type="button" className="ib" aria-label="One more" onClick={() => step(1)} disabled={delta >= 20}><Icon name="plus" /></button>
        </div>
        {next < 0 && <p className="err">A balance can’t go below zero.</p>}
        <label className="campo">Reason<textarea className="inp" rows={3} placeholder="e.g. Scanner failed, receipt checked" value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} /></label>
        {error && <p className="aviso sm" role="alert">{error}</p>}
        <button className="brm-btn brm-btn-primary brm-btn-md cheio" disabled={busy || note.trim().length < 3 || next < 0}>{busy ? "Saving…" : note.trim().length < 3 ? "Add a reason to save" : "Save the fix"}</button>
      </>}
    </form>
  </main>;
}

function Confetti() {
  return <div className="confetti" aria-hidden>{Array.from({ length: 42 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: confettiColors[i % confettiColors.length], animationDelay: `${(i % 9) * 45}ms`, ["--drift" as string]: `${((i * 29) % 140) - 70}px` }} />)}</div>;
}
