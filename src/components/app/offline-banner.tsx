"use client";

import { useOffline } from "next/offline";
import { useState } from "react";
import { Icon } from "@/components/brand";

/** StOffline board: the card stays on screen, with the time it was last brought up to date. */
export function OfflineBanner({ loadedAt }: { loadedAt: string }) {
  const offline = useOffline();
  const [time] = useState(() => new Date(loadedAt).toLocaleTimeString("en-IE", { hour: "2-digit", minute: "2-digit" }));
  if (!offline) return null;
  return <p className="aviso sm offline" role="status"><Icon name="wifiOff" size={20} /><span>You’re offline. This is your card as of {time}.</span></p>;
}
