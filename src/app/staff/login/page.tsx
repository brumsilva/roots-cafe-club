"use client";

import { useState } from "react";
import { Mascot } from "@/components/brand";

export default function StaffLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Couldn’t sign in.");
      // The panel sends baristas on to the counter.
      window.location.replace("/staff");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Couldn’t sign in."); setBusy(false); }
  }

  return <div className="split">
    <div className="split-art">
      <div className="art-word" role="img" aria-label="Roots">
        <span aria-hidden style={{ transform: "rotate(-3deg)" }}>R</span>
        <span aria-hidden style={{ position: "relative", zIndex: 1, width: 89, height: 120 }}>
          <span style={{ position: "absolute", left: -76, top: -50 }}><Mascot pose="zen" height={180} /></span>
        </span>
        <span aria-hidden style={{ transform: "rotate(2deg)" }}>O</span>
        <span aria-hidden style={{ transform: "rotate(-2deg)" }}>T</span>
        <span aria-hidden style={{ transform: "rotate(3deg)" }}>S</span>
      </div>
    </div>
    <main className="split-main">
      <form className="split-form" onSubmit={submit}>
        <div><h1 className="dm">Hi, team</h1><p className="p mu" style={{ marginTop: 8 }}>Sign in to run the club.</p></div>
        {error && <p className="aviso sm" role="alert">{error}</p>}
        <label className="campo">Work email<input className="inp" type="email" placeholder="you@roots.ie" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label className="campo">Password<input className="inp" type="password" placeholder="Your password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <button className="brm-btn brm-btn-primary brm-btn-md cheio" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <p className="sm mu">This is private. Ask your manager if you need access or a new password.</p>
        <p className="sm mu">Everything you record is saved with your name and the time.</p>
      </form>
    </main>
  </div>;
}
