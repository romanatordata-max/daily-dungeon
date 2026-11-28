import { CLASSES } from "./content";
import type { GameState } from "./engine";
import { dayNumber } from "./history";
import { relicFor } from "./lore";

const CLASS_EMOJI: Record<string, string> = { warrior: "🛡️", rogue: "🗡️", wizard: "🔮", explorer: "🧭" };

/**
 * The run as a row of ten squares, start to finish:
 * ⬛ quiet going, 🟧 hurt on the way down, 🟨 the relic lifted, 🟥 hurt on the way out,
 * then 🟩 out into daylight, or 💀 where it ended.
 */
export function runStrip(s: GameState): string {
  const trail = [...s.stats.hpTrail, s.player.hp];
  const n = 10;
  const total = Math.max(1, trail.length - 1);
  const cells: string[] = [];
  for (let c = 0; c < n; c++) {
    const a = Math.floor((c * total) / n);
    const b = Math.max(a + 1, Math.floor(((c + 1) * total) / n));
    let hurt = false;
    for (let i = a + 1; i <= b && i < trail.length; i++) if (trail[i] < trail[i - 1]) hurt = true;
    const relicHere = s.stats.relicTurn >= a && s.stats.relicTurn < b;
    const ascent = s.stats.relicTurn >= 0 && a >= s.stats.relicTurn;
    cells.push(relicHere ? "🟨" : hurt ? (ascent ? "🟥" : "🟧") : "⬛");
  }
  cells[n - 1] = s.status === "won" ? "🟩" : "💀";
  return cells.join("");
}

/** The share message. `counted` is the day's first run when this one was only practice. */
export function shareText(s: GameState, _streak = 0, counted?: { won: boolean; turns: number }): string {
  const def = CLASSES[s.cls];
  const relic = relicFor(s.dateKey).name;
  const won = counted ? counted.won : s.status === "won";
  const turns = counted ? counted.turns : s.turn;
  const lines = [
    won ? `I escaped the Daily Dungeon with ${relic}. Can you?` : `I didn't escape the Daily Dungeon today. Can you?`,
    `Day ${dayNumber(s.dateKey)} · ${def.name} · ${turns} turns`,
  ];
  try {
    if (/^https?:/.test(window.location.protocol)) lines.push(window.location.origin + window.location.pathname);
  } catch {
    /* no link */
  }
  return lines.join("\n");
}
