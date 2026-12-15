"use client";

import { Icon } from "@/components/brand";

export function SignOutButton() {
  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.replace("/staff/login");
  }
  return <button type="button" className="ib" aria-label="Sign out" onClick={signOut}><Icon name="signOut" /></button>;
}
