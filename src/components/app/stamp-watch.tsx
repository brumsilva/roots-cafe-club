"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Mascot, Stamp } from "@/components/brand";
import { itemWord } from "@/components/app/copy";
import type { ProgramBalance } from "@/server/loyalty";

const KEY = "roots:balances";
const REFRESH_MS = 15_000;
const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

type Celebration = { program: ProgramBalance; added: number };

/**
 * StampIn board. While the app is open it refreshes every 15 seconds; when a card gained stamps since this
 * phone last saw it, the screen celebrates. Nothing shows on the first visit: there is no "before" yet.
 */
export function StampWatch({ programs }: { programs: ProgramBalance[] }) {
  const router = useRouter();
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let seen: Record<string, number> | null = null;
    try { seen = JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { seen = null; }
    const now = Object.fromEntries(programs.map((program) => [program.id, program.balance]));
    try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* private mode: no celebration, the card still updates */ }
    if (!seen) return;
    const gained = programs
      .map((program) => ({ program, added: program.balance - (seen[program.id] ?? program.balance) }))
      .filter((change) => change.added > 0)
      .sort((a, b) => b.added - a.added)[0];
    if (!gained) return;
    // A beat after the screen settles, so the celebration reads as news, not as part of the page.
    const timer = setTimeout(() => setCelebration(gained), 250);
    return () => clearTimeout(timer);
  }, [programs]);

  useEffect(() => {
    const tick = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(tick); document.removeEventListener("visibilitychange", onVisible); };
  }, [router]);

  useEffect(() => {
    if (!celebration) return;
    // Focus the dialog itself: screen readers announce it, and no ring lands on a button nobody pressed.
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setCelebration(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [celebration]);

  if (!celebration) return null;
  const { program, added } = celebration;
  const full = program.ready > 0 && program.progress < added;
  const left = program.stampsRequired - program.progress;
  const line = full
    ? `Your ${program.name.toLowerCase()} card is full: ${program.reward}. Ask at the counter.`
    : `That makes ${program.progress} of ${program.stampsRequired}. ${WORDS[left] ?? left} more ${itemWord(program, left)} to go.`;

  return <div className="stamp-in" role="dialog" aria-modal="true" aria-labelledby="stamp-in-title" tabIndex={-1} ref={dialog} style={{ outline: "none" }}>
    <h1 className="dl" id="stamp-in-title">+{added} {added === 1 ? "stamp" : "stamps"}</h1>
    <p className="p">{line}</p>
    <div className="stamp-grid" aria-hidden>
      {Array.from({ length: program.stampsRequired }, (_, i) => <Stamp key={i} index={i} tone="berry" size={40}
        filled={full ? true : i < program.progress} number={i + 1} />)}
    </div>
    <div className="stamp-in-art"><Mascot pose="strut" height={180} className="dance" /></div>
    <div className="stack-12">
      <Link href="/app/card" transitionTypes={["tab"]} className="brm-btn brm-btn-primary brm-btn-md lk cheio" onClick={() => setCelebration(null)}>See my card</Link>
      <button type="button" className="brm-btn brm-btn-ghost brm-btn-md" style={{ color: "var(--on-accent)" }} onClick={() => setCelebration(null)}>Close</button>
    </div>
  </div>;
}
