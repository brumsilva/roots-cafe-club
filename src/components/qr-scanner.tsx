"use client";

import { Html5QrcodeScanner } from "html5-qrcode";
import { useEffect, useRef, useState } from "react";

export function QrScanner({ onScan }: { onScan: (value: string) => void }) {
  const [active, setActive] = useState(false);
  const onScanRef = useRef(onScan);
  useEffect(() => { onScanRef.current = onScan; }, [onScan]);
  useEffect(() => {
    if (!active) return;
    const scanner = new Html5QrcodeScanner("qr-reader", { fps: 10, qrbox: { width: 220, height: 220 }, rememberLastUsedCamera: true }, false);
    scanner.render((decoded) => { void scanner.clear(); setActive(false); onScanRef.current(decoded.trim()); }, () => undefined);
    return () => { void scanner.clear().catch(() => undefined); };
  }, [active]);
  return <div className="scan-box"><div id="qr-reader" />{!active && <button className="button button-light" style={{ width: "100%", fontSize: 12 }} onClick={() => setActive(true)}>Abrir câmera para escanear</button>}<p className="fine-print" style={{ marginBottom: 0 }}>A câmera exige HTTPS ou localhost. Também é possível digitar o código do cartão.</p></div>;
}
