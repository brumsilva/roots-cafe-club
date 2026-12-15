"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Mascot } from "@/components/brand";
import { SiteHeader } from "@/components/site-header";
import { WalletButtons } from "@/components/wallet-buttons";

type Profile = { member: { id: string; member_code: string } };
type Field = "firstName" | "lastName" | "email" | "phone" | "password";

export function JoinForm({ startSignedIn }: { startSignedIn: boolean }) {
  const router = useRouter();
  const [creating, setCreating] = useState(!startSignedIn);
  const [ready, setReady] = useState<Profile["member"] | null>(null);
  const [wallets, setWallets] = useState({ apple: false, google: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field?: Field; message: string } | null>(null);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", gender: "" });
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [locationOptIn, setLocationOptIn] = useState(false);

  useEffect(() => {
    // Someone already signed in goes straight to their card.
    fetch("/api/customer/me").then(async (response) => {
      if (response.ok) router.replace(`/card/${(await response.json() as Profile).member.member_code}`);
    }).catch(() => undefined);
    fetch("/api/wallet/status").then((response) => response.json()).then(setWallets).catch(() => undefined);
  }, [router]);

  const set = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [field]: event.target.value });
  const fieldError = (field: Field) => error?.field === field ? error.message : "";

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(null);
    try {
      const response = await fetch(creating ? "/api/customer/auth/register" : "/api/customer/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(creating
          ? { firstName: form.firstName, lastName: form.lastName, email: form.email, phone: form.phone, password: form.password, gender: form.gender || undefined, marketingOptIn, locationOptIn }
          : { email: form.email, password: form.password }),
      });
      const result = await response.json();
      if (!response.ok) { setError({ field: result.field, message: result.error ?? "Try again in a moment." }); return; }
      const profile = await fetch("/api/customer/me").then((r) => r.json()) as Profile;
      if (creating) setReady(profile.member);
      else router.replace(`/card/${profile.member.member_code}`);
    } catch {
      setError({ message: "No connection. Check your internet and try again." });
    } finally { setBusy(false); }
  }

  function switchTo(create: boolean) { setCreating(create); setError(null); }

  if (ready) return <main className="web">
    <SiteHeader />
    <section className="ready-panel" style={{ maxWidth: 560 }}>
      <h1 className="dl">You’re in</h1>
      <p className="p">Your card is ready. Keep it in your phone’s wallet and you won’t even need to open the app.</p>
      <Mascot pose="strut" height={180} color="var(--on-berry)" />
      <WalletButtons memberId={ready.id} wallets={wallets} light />
      <Link className="brm-btn brm-btn-ghost brm-btn-md" style={{ color: "var(--on-berry)" }} href={`/card/${ready.member_code}`}>See my card</Link>
    </section>
  </main>;

  return <main className="web">
    <SiteHeader />
    <div className="duo" style={{ gap: 64, paddingTop: 24 }}>
      <div className="join-side">
        <h1 className="dl">{creating ? "Get your club card" : "Welcome back"}</h1>
        <p className="p" style={{ maxWidth: 420 }}>Your account protects your card and keeps your stamps yours.</p>
        <div><Mascot pose="strut" height={260} /></div>
      </div>
      <form className="card join-form" onSubmit={submit} noValidate>
        <div className="ch" role="group" aria-label="Sign in or create account">
          <button type="button" className={`brm-chip ${creating ? "is-selected" : ""}`} aria-pressed={creating} onClick={() => switchTo(true)}>{creating && <span className="brm-chip-tick" aria-hidden>✓</span>}Create account</button>
          <button type="button" className={`brm-chip ${!creating ? "is-selected" : ""}`} aria-pressed={!creating} onClick={() => switchTo(false)}>{!creating && <span className="brm-chip-tick" aria-hidden>✓</span>}Sign in</button>
        </div>
        {error && !error.field && <p className="aviso sm" role="alert">{error.message}</p>}
        {creating && <div className="g2">
          <Input label="First name" autoComplete="given-name" value={form.firstName} onChange={set("firstName")} error={fieldError("firstName")} />
          <Input label="Last name" autoComplete="family-name" value={form.lastName} onChange={set("lastName")} error={fieldError("lastName")} />
        </div>}
        <Input label="Email" type="email" placeholder="you@email.com" autoComplete="email" value={form.email} onChange={set("email")} error={fieldError("email")} />
        {creating && <Input label="Mobile" type="tel" placeholder="08… or +353…" autoComplete="tel" value={form.phone} onChange={set("phone")} error={fieldError("phone")} />}
        <Input label="Password" type="password" placeholder={creating ? "At least 8 characters" : "Your password"} autoComplete={creating ? "new-password" : "current-password"} value={form.password} onChange={set("password")} error={fieldError("password")} />
        {creating && <>
          <label className="campo">Gender, optional
            <select className="inp" value={form.gender} onChange={set("gender")}>
              <option value="">Not saying</option><option value="female">Female</option><option value="male">Male</option>
              <option value="non_binary">Non-binary</option><option value="prefer_not_to_say">Prefer not to say</option><option value="self_described">Other</option>
            </select>
          </label>
          <label className="check-row"><input className="ck" type="checkbox" checked={marketingOptIn} onChange={(event) => setMarketingOptIn(event.target.checked)} /><span className="sm">Send me news and offers. Optional.</span></label>
          <label className="check-row"><input className="ck" type="checkbox" checked={locationOptIn} onChange={(event) => setLocationOptIn(event.target.checked)} /><span className="sm">Remind me about my card near the shop. Optional. Roots never sees your location.</span></label>
        </>}
        <button className="brm-btn brm-btn-primary brm-btn-md cheio" disabled={busy}>{busy ? (creating ? "Creating your card…" : "Signing in…") : creating ? "Create my card" : "Sign in"}</button>
        {!creating && <p className="sm mu">Forgot your password? Resetting it by email isn’t available yet.</p>}
      </form>
    </div>
  </main>;
}

function Input({ label, error, ...props }: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <div className="campo" style={{ gap: 4 }}>
    <label className="campo">{label}<input className="inp" aria-invalid={error ? true : undefined} {...props} /></label>
    {error && <p className="err" role="alert">{error}</p>}
  </div>;
}
