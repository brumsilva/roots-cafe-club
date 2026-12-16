"use client";

import Image from "next/image";
import { useState } from "react";
import { MENU, MENU_FILTERS, euro, stampLabel } from "@/content/menu";

/** Cardápio board: filter chips over the list. Ordering stays at the counter, so items aren't links. */
export function MenuList() {
  const [filter, setFilter] = useState<(typeof MENU_FILTERS)[number]["id"]>("all");
  const items = MENU.filter((item) => filter === "all" || item.program === filter);
  return <>
    <div role="group" aria-label="Filter the menu" className="chips h-scroll" style={{ gap: 8, padding: "4px 20px" }}>
      {MENU_FILTERS.map((option) => <button key={option.id} type="button" aria-pressed={filter === option.id}
        className={`brm-chip${filter === option.id ? " is-selected" : ""}`} onClick={() => setFilter(option.id)}>
        {filter === option.id && <span className="brm-chip-tick" aria-hidden>✓</span>}{option.label}
      </button>)}
    </div>
    <div key={filter} className="menu-list">
      {items.map((item, i) => <div className="li" key={item.id} style={{ "--i": i } as React.CSSProperties}>
        <Image className="foto" src={item.image} alt="" width={96} height={96} style={{ width: 96, height: 96 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 className="st">{item.name}</h2>
          <p className="sm mu">{item.description}</p>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 6 }}><span className="st num">{euro(item.priceEur)}</span><span className="sm">{stampLabel(item.program)}</span></div>
        </div>
      </div>)}
    </div>
  </>;
}
