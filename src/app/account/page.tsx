"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/brand";
import { SiteHeader } from "@/components/site-header";

type Program = { id: string; name: string; itemName: string; balance: number };
type Profile = {
  first_name: string; last_name: string; gender: string | null; email: string; phone: string;
  member: { member_code: string; marketing_opt_in: boolean; location_opt_in: boolean; programs: Program[] };
};

export default function AccountPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", gender: "", phone: "", marketingOptIn: false, locationOptIn: false });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string; field?: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch("/api/customer/me").then(async (response) => {
      if (response.status === 401 || response.status === 404) { setSignedOut(true); return; }
      const data = await response.json() as Profile;
      setProfile(data);
      setForm({ firstName: data.first_name, lastName: data.last_name, gender: data.gender ?? "", phone: data.phone, marketingOptIn: data.member.marketing_opt_in, locationOptIn: data.member.location_opt_in });
      // "Your data" links here with #your-data; the section only exists once the profile has loaded.
      if (window.location.hash) requestAnimationFrame(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView());
    }).catch(() => setNotice({ ok: false, text: "No connection. Check your internet and try again." }));
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setNotice(null);
    try {
      const response = await fetch("/api/customer/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, gender: form.gender || null }) });
      const data = await response.json();
      if (!response.ok) { setNotice({ ok: false, text: data.error ?? "Couldn’t save.", field: data.field }); return; }
      setProfile(data); setForm((current) => ({ ...current, phone: data.phone }));
      setNotice({ ok: true, text: "Saved." });
    } catch { setNotice({ ok: false, text: "No connection. Your changes weren’t saved." }); }
    finally { setSaving(false); }
  }

  if (signedOut) return <main className="web"><SiteHeader />
    <div className="brm-empty"><h1 className="brm-empty-title">Sign in first</h1><p className="p mu">Your details are only shown to you.</p>
      <Link className="brm-btn brm-btn-primary brm-btn-md" href="/join?mode=signin" style={{ marginTop: 16 }}>Sign in</Link></div>
  </main>;

  if (!profile) return <main className="web" aria-busy="true"><SiteHeader /><div className="esq" style={{ height: 480, maxWidth: 640 }} />{notice && <p className="err" role="alert">{notice.text}</p>}</main>;

  const set = (field: "firstName" | "lastName" | "gender" | "phone") => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [field]: event.target.value });

  return <main className="web">
    <SiteHeader><Link className="brm-btn brm-btn-ghost brm-btn-md" href="/app">My card</Link></SiteHeader>
    <div style={{ maxWidth: 640, display: "flex", flexDirection: "column", gap: 40 }}>
      <Link className="back" href="/app/you" transitionTypes={["nav-back"]}><span className="ib"><Icon name="back" /></span>Back</Link>

      <form className="field-stack" onSubmit={save} noValidate>
        <h1 className="dm">Your details</h1>
        <div className="g2">
          <label className="campo">First name<input className="inp" autoComplete="given-name" value={form.firstName} onChange={set("firstName")} aria-invalid={notice?.field === "firstName" || undefined} /></label>
          <label className="campo">Last name<input className="inp" autoComplete="family-name" value={form.lastName} onChange={set("lastName")} aria-invalid={notice?.field === "lastName" || undefined} /></label>
        </div>
        <label className="campo">Email<input className="inp" value={profile.email} readOnly aria-describedby="email-note" /></label>
        <p className="sm mu" id="email-note">Changing your email needs a confirmation we can’t send yet.</p>
        <label className="campo">Mobile<input className="inp" type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} aria-invalid={notice?.field === "phone" || undefined} /></label>
        <label className="campo">Gender, optional
          <select className="inp" value={form.gender} onChange={set("gender")}>
            <option value="">Not saying</option><option value="female">Female</option><option value="male">Male</option>
            <option value="non_binary">Non-binary</option><option value="prefer_not_to_say">Prefer not to say</option><option value="self_described">Other</option>
          </select>
        </label>
        <h2 className="tt" style={{ marginTop: 16 }}>Your choices</h2>
        <label className="topo card" style={{ flexWrap: "nowrap" }}><span><b className="st">News and offers</b><br /><span className="sm mu">Off unless you turn it on.</span></span><input className="sw" type="checkbox" role="switch" checked={form.marketingOptIn} onChange={(event) => setForm({ ...form, marketingOptIn: event.target.checked })} /></label>
        <label className="topo card" style={{ flexWrap: "nowrap" }}><span><b className="st">Reminder near the shop</b><br /><span className="sm mu">Your phone’s wallet shows the card nearby. Roots never sees your location.</span></span><input className="sw" type="checkbox" role="switch" checked={form.locationOptIn} onChange={(event) => setForm({ ...form, locationOptIn: event.target.checked })} /></label>
        {notice && <p className={notice.ok ? "sm" : "err"} role={notice.ok ? "status" : "alert"}>{notice.text}</p>}
        <button className="brm-btn brm-btn-primary brm-btn-md" style={{ alignSelf: "flex-start" }} disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
      </form>

      <PasswordForm />

      <section className="field-stack" id="your-data">
        <h2 className="dm">Your data</h2>
        <div className="card field-stack" style={{ gap: 12 }}>
          <h3 className="st">Get a copy</h3>
          <p className="p mu">Your details, cards and full history in one file.</p>
          <a className="brm-btn brm-btn-secondary brm-btn-md" style={{ alignSelf: "flex-start" }} href="/api/customer/data" download>Download my data</a>
        </div>
        <div className="card field-stack" style={{ gap: 12 }}>
          <h3 className="st">What we keep</h3>
          <p className="p mu">Your name, email and mobile, to protect your card. Your stamps, to run the club. We never see where you are.</p>
        </div>
        <h3 className="st" style={{ marginTop: 8 }}>Delete account</h3>
        <p className="p mu">Your card stops working and your stamps are gone for good.</p>
        <button type="button" className="brm-btn brm-btn-danger brm-btn-md" style={{ alignSelf: "flex-start" }} onClick={() => setDeleting(true)}>Delete my account</button>
      </section>
    </div>
    {deleting && <DeleteDialog programs={profile.member.programs} onClose={() => setDeleting(false)} />}
  </main>;
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string; field?: string } | null>(null);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setNotice(null);
    try {
      const response = await fetch("/api/customer/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current, next }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setNotice({ ok: false, text: data.error ?? "Couldn’t change it.", field: data.field }); return; }
      setCurrent(""); setNext(""); setNotice({ ok: true, text: "Password changed." });
    } catch { setNotice({ ok: false, text: "No connection. Your password wasn’t changed." }); }
    finally { setBusy(false); }
  }
  return <form className="field-stack" onSubmit={submit} noValidate>
    <h2 className="tt">Password</h2>
    <label className="campo">Current password<input className="inp" type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} aria-invalid={notice?.field === "current" || undefined} /></label>
    <label className="campo">New password<input className="inp" type="password" autoComplete="new-password" minLength={8} value={next} onChange={(event) => setNext(event.target.value)} aria-invalid={notice?.field === "next" || undefined} aria-describedby="new-password-note" /></label>
    <p className="sm mu" id="new-password-note">At least 8 characters.</p>
    {notice && <p className={notice.ok ? "sm" : "err"} role={notice.ok ? "status" : "alert"}>{notice.text}</p>}
    <button className="brm-btn brm-btn-secondary brm-btn-md" style={{ alignSelf: "flex-start" }} disabled={busy || !current || next.length < 8}>{busy ? "Changing…" : "Change password"}</button>
  </form>;
}

function DeleteDialog({ programs, onClose }: { programs: Program[]; onClose: () => void }) {
  const [understood, setUnderstood] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const kept = programs.filter((program) => program.balance > 0);
  const loss = kept.length
    ? `You’ll lose ${kept.map((program) => `${program.balance} ${program.id === "bowl" ? "bowl" : program.itemName}`).join(", ").replace(/, ([^,]*)$/, " and $1")} stamps. We can’t bring them back.`
    : "Your card will stop working. We can’t bring it back.";

  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  async function remove(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/customer/me", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password, confirm: true }) });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Couldn’t delete the account."); return; }
      window.location.replace("/");
    } catch { setError("No connection. Nothing was deleted."); }
    finally { setBusy(false); }
  }

  return <div className="veu" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="dlg" role="dialog" aria-modal="true" aria-labelledby="delete-title" onSubmit={remove}>
      <h2 className="tt" id="delete-title">Delete your account?</h2>
      <p className="p">{loss}</p>
      <label className="check-row"><input className="ck" type="checkbox" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} autoFocus /><span className="p">I understand my stamps will be lost.</span></label>
      <label className="campo">Your password<input className="inp" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="ch">
        <button className="brm-btn brm-btn-danger solid brm-btn-md" disabled={!understood || !password || busy}>{busy ? "Deleting…" : "Delete for good"}</button>
        <button type="button" className="brm-btn brm-btn-ghost brm-btn-md" onClick={onClose}>Keep my card</button>
      </div>
    </form>
  </div>;
}
