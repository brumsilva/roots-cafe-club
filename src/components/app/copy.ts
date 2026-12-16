import type { ProgramBalance } from "@/server/loyalty";

const NOUN: Record<string, string> = { coffee: "coffee", bowl: "bowl", sandwich: "sandwich" };

/** "coffee" / "coffees": the short word the design uses for a card's item. */
export function itemWord(program: Pick<ProgramBalance, "id" | "itemName">, count: number) {
  const noun = NOUN[program.id] ?? program.itemName;
  return count === 1 ? noun : `${noun}${noun.endsWith("h") ? "es" : "s"}`;
}

export function stampsToGo(program: ProgramBalance) {
  return program.stampsRequired - program.progress;
}

/** The line under the berry card on Home. */
export function cardSentence(program: ProgramBalance) {
  if (program.ready > 0) return `A free ${itemWord(program, 1)} is waiting for you.`;
  const left = stampsToGo(program);
  return `${left} more ${itemWord(program, left)} and the next is free.`;
}
