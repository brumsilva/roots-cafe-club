import { MASCOT_RATIO, MASCOT_SVG, type MascotPose } from "@/components/mascot-art";

/** The ROOTS wordmark: Titan One letters, each tipped a little, as on the cups and the billboard. */
export function Wordmark({ size = 40, className }: { size?: number; className?: string }) {
  const tilt = [-3, 0, 2, -2, 3];
  return <span className={`wordmark ${className ?? ""}`} role="img" aria-label="Roots" style={{ fontSize: size }}>
    {"ROOTS".split("").map((letter, i) => <span aria-hidden key={i} style={{ transform: `rotate(${tilt[i]}deg)` }}>{letter}</span>)}
  </span>;
}

/** The welcome lockup: ROOTS with the zen mascot standing in for the first O (BoasVindas board). */
export function Lockup({ size = 96, color = "var(--on-accent)" }: { size?: number; color?: string }) {
  const k = size / 96;
  return <span className="lockup" role="img" aria-label="Roots" style={{ fontSize: size, color }}>
    <span aria-hidden style={{ transform: "rotate(-3deg)" }}>R</span>
    <span aria-hidden className="lockup-o" style={{ width: 71 * k, height: size }}>
      <span style={{ position: "absolute", left: -60 * k, top: -40 * k }}><Mascot pose="zen" height={144 * k} className="mascot-zen" /></span>
    </span>
    <span aria-hidden style={{ transform: "rotate(2deg)" }}>O</span>
    <span aria-hidden style={{ transform: "rotate(-2deg)" }}>T</span>
    <span aria-hidden style={{ transform: "rotate(3deg)" }}>S</span>
  </span>;
}

/** The açaí-berry mascot. It is decoration: screen readers skip it unless it gets a label. */
export function Mascot({ pose = "run", height = 160, color = "var(--berry-print)", label, className }: {
  pose?: MascotPose; height?: number; color?: string; label?: string; className?: string;
}) {
  return <span
    className={`mascot ${className ?? ""}`}
    role={label ? "img" : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    style={{ width: Math.round(height * MASCOT_RATIO[pose]), height, color }}
    // Static art from the design system bundle, never user input.
    dangerouslySetInnerHTML={{ __html: MASCOT_SVG[pose] }}
  />;
}

/** One stamp on a card: a little striped berry when earned, a dashed circle with its number when not. */
export function Stamp({ filled, number, size = 44, index = 0, tone = "peach" }: { filled: boolean; number: number; size?: number; index?: number; tone?: "peach" | "berry" }) {
  if (!filled) return <span className="stamp-empty num" style={{ width: size, height: size }}>{number}</span>;
  const fill = tone === "berry" ? "var(--berry-print)" : "var(--peach)";
  const stripe = tone === "berry" ? "var(--terracotta)" : "var(--berry)";
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="stamp-full" style={{ "--i": index } as React.CSSProperties}>
    <path d="M24 12C21 4 12 3 7 8c6 3 12 4 17 4zM24 12c1-7 9-10 16-6-3 5-10 7-16 6z" fill="none" stroke={fill} strokeWidth="2" strokeLinejoin="round" />
    <ellipse cx="24" cy="29" rx="17.5" ry="16.5" fill={fill} transform="rotate(-8 24 29)" />
    <path d="M5 23q19-8 38-5M5 32q20-7 39-5M8 41q16-7 32-5" fill="none" stroke={stripe} strokeWidth="2.6" />
  </svg>;
}

const ICONS = {
  overview: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  customer: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0",
  gift: "M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-2 0-5-.5-5-3a2 2 0 0 1 2-2c2 0 3 3 3 5zM12 9c2 0 5-.5 5-3a2 2 0 0 0-2-2c-2 0-3 3-3 5z",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4",
  cup: "M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M9 3v2M13 3v2",
  box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  team: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M17.5 14.5A6 6 0 0 1 21 20",
  list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2",
  signOut: "M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M4 12h11M11 8l4 4-4 4",
  back: "M15 5l-7 7 7 7",
  minus: "M5 12h14",
  plus: "M12 5v14M5 12h14",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4 4",
  scan: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  more: "M6 12h.01M12 12h.01M18 12h.01",
  tag: "M3 12V4h8l9 9-8 8zM7.5 8.5h.01",
  home: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v2M14 20h2M18 18h2v2",
  chevron: "M9 5l7 7-7 7",
  wifiOff: "M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.2-2.6M19 12.9a10 10 0 0 0-2.4-1.8M2 8.8a15 15 0 0 1 4.5-2.8M22 8.8A15 15 0 0 0 10.7 5M12 20h.01",
} as const;
export type IconName = keyof typeof ICONS;

/** Line icons from the design: 2px strokes in the text colour. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={ICONS[name]} />
  </svg>;
}

/** The progress line under each card: ink on a hairline track. */
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  return <div className="med" role="img" aria-label={label}>
    <div className="med-fill" style={{ width: `${Math.round(100 * Math.min(value, max) / max)}%` }} />
  </div>;
}
