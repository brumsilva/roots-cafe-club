"use client";

import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/brand";

const KEY = "roots:install-hint-dismissed";
const noSubscription = () => () => {};

/** Safari has no install button, so iPhone customers get one line on how to put Roots on the Home Screen. */
function shouldShow() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const installed = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia("(display-mode: standalone)").matches;
  let dismissed = false;
  try { dismissed = localStorage.getItem(KEY) === "1"; } catch { /* private mode */ }
  return ios && !installed && !dismissed;
}

export function InstallHint() {
  const eligible = useSyncExternalStore(noSubscription, shouldShow, () => false);
  const [closed, setClosed] = useState(false);
  if (!eligible || closed) return null;
  function close() {
    try { localStorage.setItem(KEY, "1"); } catch { /* private mode: it just comes back next time */ }
    setClosed(true);
  }
  return <div className="nota install-hint" role="note">
    <p className="sm" style={{ flex: 1 }}><b>Keep Roots on your Home Screen.</b> Tap Share, then “Add to Home Screen”.</p>
    <button type="button" className="ib" style={{ width: 36, height: 36 }} aria-label="Dismiss" onClick={close}><Icon name="plus" size={18} /></button>
  </div>;
}
