"use client";

import { useState } from "react";

/** "Add to … Wallet" buttons, or the design's note when Wallet isn't set up for the shop. */
export function WalletButtons({ memberId, wallets, light = false, compact = false }: { memberId: string; wallets: { apple: boolean; google: boolean }; light?: boolean; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function addGoogle() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/wallet/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: memberId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Couldn’t add the card.");
      window.location.assign(data.url);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Couldn’t add the card."); setBusy(false); }
  }
  if (!wallets.apple && !wallets.google) return <p className={light ? "sm" : "sm mu"}>Wallet isn’t set up for this shop yet. This card and its QR already work at the counter.</p>;
  // In the app the design puts both buttons side by side, named only by the wallet.
  if (compact) return <div className="field-stack" style={{ gap: 8 }}>
    <div className="two-up">
      {wallets.apple && <a className="brm-btn brm-btn-secondary brm-btn-sm lk" style={{ minHeight: 48 }} href={`/api/wallet/apple/${memberId}`}>Apple Wallet</a>}
      {wallets.google && <button type="button" className="brm-btn brm-btn-secondary brm-btn-sm" style={{ minHeight: 48 }} onClick={addGoogle} disabled={busy}>Google Wallet</button>}
    </div>
    {error && <p className="err" role="alert">{error}</p>}
  </div>;
  return <div className="field-stack" style={{ gap: 8 }}>
    <div className="ch">
      {wallets.google && <button type="button" className="brm-btn brm-btn-secondary brm-btn-md" onClick={addGoogle} disabled={busy}>Add to Google Wallet</button>}
      {wallets.apple && <a className="brm-btn brm-btn-secondary brm-btn-md" href={`/api/wallet/apple/${memberId}`}>Add to Apple Wallet</a>}
    </div>
    {error && <p className="err" role="alert">{error}</p>}
  </div>;
}
