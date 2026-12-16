"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** The ON column: pausing hides the offer from the app at once; the server decides "Running" vs "Scheduled". */
export function OfferToggle({ id, active, state }: { id: string; active: boolean; state: string }) {
  const router = useRouter();
  const [on, setOn] = useState(active);
  const [error, setError] = useState("");
  async function toggle() {
    const next = !on; setOn(next); setError("");
    try {
      const response = await fetch(`/api/staff/promotions/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: next }) });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? "Couldn’t change it.");
      router.refresh();
    } catch (cause) { setOn(!next); setError(cause instanceof Error ? cause.message : "Couldn’t change it."); }
  }
  return <label style={{ display: "flex", alignItems: "center", gap: 10 }}>
    <input className="sw" type="checkbox" role="switch" checked={on} onChange={toggle} aria-describedby={error ? `offer-${id}-error` : undefined} />
    <span className="sm">{on ? state : "Paused"}</span>
    {error && <span className="err" id={`offer-${id}-error`} role="alert">{error}</span>}
  </label>;
}
