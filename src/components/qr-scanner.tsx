"use client";

import { Html5Qrcode } from "html5-qrcode";
import { useEffect, useRef, useState } from "react";

type CameraState = "idle" | "starting" | "on" | "denied" | "none" | "insecure";

/** The counter's viewfinder. The camera only starts when the barista asks, and stops after one code. */
export function QrScanner({ onScan }: { onScan: (value: string) => void }) {
  const [state, setState] = useState<CameraState>("idle");
  const onScanRef = useRef(onScan);
  const scanner = useRef<Html5Qrcode | null>(null);
  useEffect(() => { onScanRef.current = onScan; }, [onScan]);
  useEffect(() => () => { const current = scanner.current; if (current?.isScanning) void current.stop().catch(() => undefined); }, []);

  async function start() {
    if (!window.isSecureContext) { setState("insecure"); return; }
    setState("starting");
    try {
      scanner.current ??= new Html5Qrcode("qr-reader", false);
      await scanner.current.start({ facingMode: "environment" }, { fps: 10, qrbox: 220 }, (decoded) => {
        void scanner.current?.stop().catch(() => undefined);
        setState("idle");
        onScanRef.current(decoded.trim());
      }, () => undefined);
      setState("on");
    } catch (error) {
      const name = (error as { name?: string })?.name ?? String(error);
      setState(/NotAllowed|Permission/i.test(name) ? "denied" : /NotFound|Overconstrained|no camera/i.test(name) ? "none" : "denied");
    }
  }

  const message: Record<CameraState, { title: string; detail?: string } | null> = {
    idle: { title: "Point at the customer’s QR" },
    starting: { title: "Opening the camera…" },
    on: null,
    denied: { title: "The camera is blocked", detail: "Allow the camera for this site in your browser settings, or type the code below." },
    none: { title: "No camera found", detail: "Type the code under the customer’s QR instead." },
    insecure: { title: "The camera needs a secure link", detail: "Open the counter over https, or type the code below." },
  };
  const shown = message[state];
  return <div className="field-stack" style={{ gap: 16 }}>
    <div className="viewfinder">
      <div id="qr-reader" />
      {shown && <div style={{ position: "relative", zIndex: 1, maxWidth: 260 }} role="status"><p className="st">{shown.title}</p>{shown.detail && <p className="sm" style={{ marginTop: 6 }}>{shown.detail}</p>}</div>}
    </div>
    {(state === "idle" || state === "denied") && <button type="button" className="brm-btn brm-btn-md btn-peach cheio" onClick={start}>{state === "denied" ? "Try the camera again" : "Scan with the camera"}</button>}
    {state === "on" && <button type="button" className="brm-btn brm-btn-md btn-light cheio" onClick={() => { void scanner.current?.stop().catch(() => undefined); setState("idle"); }}>Stop the camera</button>}
  </div>;
}
