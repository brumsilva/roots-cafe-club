"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/brand";
import { PendingOperation } from "@/components/pending-operation";

type Program = { id: string; name: string; balance: number; stampsRequired: number; progress: number };

/** "Fix a balance": pick the card, the change and a reason. The ledger keeps who did it and why. */
export function FixBalance({ code, programs, name }: { code: string; programs: Program[]; name: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="brm-btn brm-btn-secondary brm-btn-md" onClick={() => setOpen(true)}>Fix a balance</button>
    {open && <FixDialog code={code} programs={programs} name={name} onClose={() => setOpen(false)} />}
  </>;
}

function FixDialog({ code, programs, name, onClose }: { code: string; programs: Program[]; name: string; onClose: () => void }) {
  const router = useRouter();
  const [programId, setProgramId] = useState(programs[0]?.id ?? "coffee");
  const [delta, setDelta] = useState(1);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(new PendingOperation());
  const program = programs.find((candidate) => candidate.id === programId)!;
  const next = program.balance + delta;

  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const body = JSON.stringify({ code, program: programId, delta, note: note.trim() });
    try {
      const response = await fetch("/api/staff/adjust", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": pending.current.keyFor(body) }, body });
      const data = await response.json();
      if (response.status < 500) pending.current.settle();
      if (response.status === 401) { window.location.replace("/staff/login"); return; }
      if (!response.ok) { setError(data.error ?? "Couldn’t save the fix."); return; }
      onClose(); router.refresh();
    } catch { setError("No answer from the server. Try again: it won’t count twice."); }
    finally { setBusy(false); }
  }

  return <div className="veu" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="dlg" role="dialog" aria-modal="true" aria-labelledby="fix-title" onSubmit={save}>
      <h2 className="tt" id="fix-title">Fix a balance</h2>
      <div className="ch" role="group" aria-label="Which card">
        {programs.map((candidate) => <button type="button" key={candidate.id} className={`brm-chip ${candidate.id === programId ? "is-selected" : ""}`} aria-pressed={candidate.id === programId} onClick={() => { setProgramId(candidate.id); setDelta(1); }}>{candidate.id === programId && <span className="brm-chip-tick" aria-hidden>✓</span>}{candidate.name}</button>)}
      </div>
      <p className="p">{program.name} card, {program.balance} {program.balance === 1 ? "stamp" : "stamps"} today.</p>
      <div className="stepper">
        <button type="button" className="ib" aria-label="One less" onClick={() => setDelta(delta - 1 === 0 ? -1 : delta - 1)} disabled={next - 1 < 0 || delta <= -20}><Icon name="minus" /></button>
        <output className="tt num" aria-live="polite" style={{ width: 44 }}>{delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`}</output>
        <button type="button" className="ib" aria-label="One more" onClick={() => setDelta(delta + 1 === 0 ? 1 : delta + 1)} disabled={delta >= 20}><Icon name="plus" /></button>
        <span className="p mu">New balance {next}</span>
      </div>
      {next < 0 && <p className="err">A balance can’t go below zero.</p>}
      <label className="campo">Reason<input className="inp" placeholder="e.g. Scanner failed, receipt checked" value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} autoFocus /></label>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="ch">
        <button className="brm-btn brm-btn-primary brm-btn-md" disabled={busy || note.trim().length < 3 || next < 0}>{busy ? "Saving…" : note.trim().length < 3 ? "Add a reason to save" : "Save the fix"}</button>
        <button type="button" className="brm-btn brm-btn-ghost brm-btn-md" onClick={onClose}>Cancel</button>
      </div>
      <p className="sm mu">Goes into {name}’s history with your name.</p>
    </form>
  </div>;
}
