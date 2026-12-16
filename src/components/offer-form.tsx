"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/brand";

/**
 * New offer (PainelPromoção board), the "Just a message" kind: it shows in the app while it runs.
 * Extra stamps, set prices and free extras need the counter to apply them, so they come with promotion rules.
 */
export function OfferForm() {
  const router = useRouter();
  const [form, setForm] = useState({ title: "", message: "", starts: "", ends: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value });
  const iso = (local: string) => local ? new Date(local).toISOString() : undefined;
  const preview = form.starts || form.ends
    ? [form.starts && new Date(form.starts).toLocaleString("en-IE", { weekday: "short", hour: "2-digit", minute: "2-digit" }), form.ends && `to ${new Date(form.ends).toLocaleString("en-IE", { weekday: "short", hour: "2-digit", minute: "2-digit" })}`].filter(Boolean).join(" ")
    : "Until you pause it";

  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/staff/promotions", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: form.title, message: form.message, startsAt: iso(form.starts), endsAt: iso(form.ends) }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setError(data.error ?? "Couldn’t save the offer."); return; }
      router.push("/staff/offers"); router.refresh();
    } catch { setError("No connection. The offer wasn’t saved."); }
    finally { setBusy(false); }
  }

  return <>
    <Link className="back" href="/staff/offers"><Icon name="back" />Offers</Link>
    <div><h1 className="dm">New offer</h1><p className="p mu" style={{ marginTop: 8 }}>It shows in the app while it’s running.</p></div>
    <div className="duo" style={{ gap: 24 }}>
      <form className="field-stack" style={{ flex: "1 1 420px", maxWidth: 560 }} onSubmit={save} noValidate>
        <label className="campo">Title<input className="inp" maxLength={80} value={form.title} onChange={set("title")} placeholder="Double coffee stamps" required /></label>
        <label className="campo">What customers read<input className="inp" maxLength={240} value={form.message} onChange={set("message")} placeholder="Every coffee counts twice today, 2pm to 5pm." required /></label>
        <div className="g2">
          <label className="campo">Starts<input className="inp" type="datetime-local" value={form.starts} onChange={set("starts")} /></label>
          <label className="campo">Ends<input className="inp" type="datetime-local" value={form.ends} onChange={set("ends")} /></label>
        </div>
        <p className="sm mu">Leave the dates empty to run it until you pause it.</p>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="ch" style={{ gap: 16 }}>
          <button className="brm-btn brm-btn-primary brm-btn-md" disabled={busy || form.title.trim().length < 2 || form.message.trim().length < 2}>{busy ? "Saving…" : "Save offer"}</button>
          <Link className="brm-btn brm-btn-ghost brm-btn-md" href="/staff/offers">Cancel</Link>
        </div>
      </form>
      <aside style={{ flex: "1 1 280px", maxWidth: 360, display: "flex", flexDirection: "column", gap: 12 }} aria-label="Preview">
        <h2 className="tt">In the app</h2>
        <article className="nota" style={{ padding: 20 }}>
          <h3 className="tt" style={{ fontSize: 20 }}>{form.title || "Your title"}</h3>
          <p className="p" style={{ marginTop: 4 }}>{form.message || "What customers read."}</p>
          <p className="sm" style={{ marginTop: 12 }}>{preview}</p>
        </article>
        <p className="sm mu">Stamps don’t change: the counter adds stamps as usual.</p>
      </aside>
    </div>
  </>;
}
