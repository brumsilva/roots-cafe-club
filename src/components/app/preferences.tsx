"use client";

import { useState } from "react";

type Details = { firstName: string; lastName: string; gender: string | null; phone: string };
type Choices = { marketingOptIn: boolean; locationOptIn: boolean };

/**
 * Perfil board, Notifications. Each switch saves at once; if the save fails it flips back and says so.
 * The design's "My card" switch is left out on the web: stamp alerts come from the Wallet pass, not this page.
 */
export function Preferences({ details, initial }: { details: Details; initial: Choices }) {
  const [choices, setChoices] = useState(initial);
  const [error, setError] = useState("");

  async function toggle(key: keyof Choices) {
    const next = { ...choices, [key]: !choices[key] };
    setChoices(next); setError("");
    try {
      const response = await fetch("/api/customer/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...details, ...next }) });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? "Couldn’t save.");
    } catch (cause) {
      setChoices(choices);
      setError(cause instanceof Error && cause.message !== "Failed to fetch" ? cause.message : "No connection. That change wasn’t saved.");
    }
  }

  return <section>
    <h2 className="tt">Notifications</h2>
    <label className="li"><span style={{ flex: 1 }}><span className="st" style={{ display: "block" }}>News and offers</span><span className="sm mu" style={{ display: "block" }}>Two a week at most</span></span>
      <input className="sw" type="checkbox" role="switch" checked={choices.marketingOptIn} onChange={() => toggle("marketingOptIn")} /></label>
    <label className="li"><span style={{ flex: 1 }}><span className="st" style={{ display: "block" }}>Reminder near the shop</span><span className="sm mu" style={{ display: "block" }}>Through your wallet card</span></span>
      <input className="sw" type="checkbox" role="switch" checked={choices.locationOptIn} onChange={() => toggle("locationOptIn")} /></label>
    {error && <p className="err" role="alert" style={{ marginTop: 8 }}>{error}</p>}
  </section>;
}

export function CustomerSignOut() {
  async function signOut() {
    await fetch("/api/customer/auth/logout", { method: "POST" }).catch(() => undefined);
    try { localStorage.removeItem("roots:balances"); } catch { /* nothing stored */ }
    window.location.replace("/join?mode=signin");
  }
  return <button type="button" className="brm-btn brm-btn-secondary brm-btn-md" style={{ width: "100%" }} onClick={signOut}>Sign out</button>;
}
