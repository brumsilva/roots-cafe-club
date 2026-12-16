"use client";

import { useState } from "react";
import { Stamp } from "@/components/brand";
import type { ProgramBalance } from "@/server/loyalty";

/** Cartão board: one QR, three cards; the chips switch which card's stamps show under it. */
export function CardPrograms({ programs }: { programs: ProgramBalance[] }) {
  const [selected, setSelected] = useState(programs[0]?.id);
  const program = programs.find((item) => item.id === selected) ?? programs[0];
  if (!program) return null;
  return <>
    <div role="group" aria-label="Loyalty card" className="chips">
      {programs.map((item) => <button key={item.id} type="button" aria-pressed={item.id === program.id}
        className={`brm-chip brm-chip-peach${item.id === program.id ? " is-selected" : ""}`} onClick={() => setSelected(item.id)}>
        {item.id === program.id && <span className="brm-chip-tick" aria-hidden>✓</span>}{item.name}
      </button>)}
    </div>
    <section className="stack-14" key={program.id}>
      <div className="row-between" style={{ alignItems: "baseline", gap: 12 }}>
        <h2 className="st">{program.ready > 0 ? `${program.ready} ready: ${program.reward}` : program.reward}</h2>
        <span className="sm num" style={{ flex: "none" }}>{program.progress} of {program.stampsRequired}</span>
      </div>
      <div className="stamp-grid" role="img" aria-label={`${program.progress} of ${program.stampsRequired} stamps`}>
        {Array.from({ length: program.stampsRequired }, (_, i) => <Stamp key={i} index={i} size={40} filled={i < program.progress} number={i + 1} />)}
      </div>
    </section>
  </>;
}
