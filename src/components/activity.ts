import type { ActivityRow } from "@/server/loyalty";

const TZ = process.env.CAFE_TIME_ZONE ?? "Europe/Dublin";

export function when(iso: string) {
  return new Date(iso).toLocaleString("en-IE", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).replace(" am", "am").replace(" pm", "pm");
}

export function timeOnly(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}

/** How one ledger row reads to the team: "+2 coffee", "Free coffee", "Fix: −1 bowl". */
export function describe(row: Pick<ActivityRow, "event_type" | "stamps_delta" | "program_id">) {
  const item = row.program_id === "coffee" ? "coffee" : row.program_id;
  if (row.event_type === "redemption") return row.program_id === "coffee" ? "Free coffee" : `Free small açaí, ${item} card`;
  const sign = row.stamps_delta > 0 ? "+" : "−";
  return `${row.event_type === "adjustment" ? "Fix: " : ""}${sign}${Math.abs(row.stamps_delta)} ${item}`;
}

export function detail(row: Pick<ActivityRow, "event_type" | "note">) {
  if (row.event_type === "purchase") return "From the counter";
  if (row.event_type === "redemption") return "Reward redeemed";
  return `Fix: “${row.note ?? ""}”`;
}

export function greeting(name: string) {
  const hour = Number(new Date().toLocaleString("en-IE", { timeZone: TZ, hour: "numeric", hour12: false }));
  const part = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return `${part}, ${name.split(/\s+/)[0]}`;
}

export function today() {
  return new Date().toLocaleDateString("en-IE", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
}
