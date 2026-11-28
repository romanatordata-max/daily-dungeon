// Headless balance sim. Bundle: esbuild scripts/sim.ts --bundle --platform=node --format=esm
import { play, type Result } from "../src/game/bots";
import { TUNING } from "../src/game/tuning";
export { play, TUNING };
export type { Result };
export { setTrace } from "../src/game/bots";

// ---------------------------------------------------------------- report
if (!process.argv.includes("--lib")) {
const days = Number(process.argv[2] ?? 120);
const start = new Date(Date.UTC(2026, 11, 1));
const rows: Result[] = [];
for (let k = 0; k < days; k++) {
  const d = new Date(start.getTime() + k * 86400000).toISOString().slice(0, 10);
  for (const bot of ["careful", "greedy", "sneak"] as Bot[]) rows.push(play(d, bot));
}
const pct = (a: number[], p: number) => {
  const b = [...a].sort((x, y) => x - y);
  return b[Math.min(b.length - 1, Math.floor(p * b.length))];
};
const summary: Record<string, unknown>[] = [];
for (const bot of ["careful", "greedy"]) {
  for (const cls of ["all", "warrior", "rogue", "wizard", "explorer"]) {
    const r = rows.filter((x) => x.bot === bot && (cls === "all" || x.cls === cls));
    const wins = r.filter((x) => x.won);
    const causes: Record<string, number> = {};
    for (const x of r) if (!x.won) causes[x.cause] = (causes[x.cause] ?? 0) + 1;
    summary.push({
      bot,
      cls,
      n: r.length,
      winPct: Math.round((100 * wins.length) / r.length),
      turnsMed: pct(r.map((x) => x.turns), 0.5),
      turnsP90: pct(r.map((x) => x.turns), 0.9),
      descentMed: pct(r.map((x) => x.descentTurns), 0.5),
      pathMed: pct(r.map((x) => x.pathLen), 0.5),
      minGapMed: pct(wins.map((x) => x.minGap), 0.5),
      hpLeftMed: pct(wins.map((x) => x.hpLeft), 0.5),
      losses: causes,
    });
  }
}
if (process.argv.includes("--json")) console.log(JSON.stringify({ summary, rows }));
else console.table(summary.map((x) => ({ ...x, losses: JSON.stringify(x.losses) })));
}
