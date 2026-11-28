import { play, TUNING } from "./sim";
const days = 200;
const dates = Array.from({ length: days }, (_, k) => new Date(Date.UTC(2026, 11, 1) + k * 86400000).toISOString().slice(0, 10));
const med = (a: number[], p = 0.5) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
export function report(label: string) {
  const c = dates.map((d) => play(d, "careful"));
  const g = dates.map((d) => play(d, "greedy"));
  const sn = dates.map((d) => play(d, "sneak"));
  const lost = c.filter((r) => !r.won);
  const killers: Record<string, number> = {};
  for (const r of lost) { const k = (r.diedOnAscent ? "ASC " : "DESC ") + r.cause.replace(/Killed by (the |a )?/, "").replace(".", ""); killers[k] = (killers[k] ?? 0) + 1; }
  const byCls: Record<string, number> = {};
  for (const cls of ["warrior", "rogue", "wizard", "explorer"]) { const r = c.filter((x) => x.cls === cls); byCls[cls] = Math.round(100 * r.filter((x) => x.won).length / r.length); }
  const w = c.filter((r) => r.won);
  const snByCls: Record<string, number> = {};
  for (const cls of ["warrior", "rogue", "wizard", "explorer"]) { const r = sn.filter((x) => x.cls === cls); snByCls[cls] = Math.round(100 * r.filter((x) => x.won).length / r.length); }
  const snW = sn.filter((r) => r.won);
  console.log(`\n== ${label}\nSNEAK win ${Math.round(100 * snW.length / days)}% by class ${JSON.stringify(snByCls)} | turns med ${med(sn.map((r) => r.turns))} p90 ${med(sn.map((r) => r.turns), 0.9)} | kills med ${med(sn.map((r) => r.kills))} vs brawler ${med(c.map((r) => r.kills))} | hpLeft med ${med(snW.map((r) => r.hpLeft))}`);
  console.log(`brawler ${Math.round(100 * w.length / days)}%  greedy win ${Math.round(100 * g.filter((r) => r.won).length / days)}%  by class ${JSON.stringify(byCls)}`);
  console.log(`turns med ${med(c.map((r) => r.turns))} p90 ${med(c.map((r) => r.turns), 0.9)} | descent med ${med(c.map((r) => r.descentTurns))} ascent med ${med(w.map((r) => r.ascentTurns))} | path ${med(c.map((r) => r.pathLen))} | winners' closest collapse gap med ${med(w.map((r) => r.minGap))} p10 ${med(w.map((r) => r.minGap), 0.1)} | hpLeft med ${med(w.map((r) => r.hpLeft))}`);
  const sprung = (r: typeof c) => r.reduce((a, x) => a + x.chestTraps, 0);
  console.log(`chest traps sprung: careful ${sprung(c)} over ${days} runs, greedy ${sprung(g)} | greedy median turns ${med(g.map((r) => r.turns))}`);
  console.log(`level at guardian: brawler med ${med(c.map((r) => r.levelAtGuardian))}, sneak med ${med(sn.map((r) => r.levelAtGuardian))} | final level brawler ${med(c.map((r) => r.finalLevel))} sneak ${med(sn.map((r) => r.finalLevel))}`);
  const byLvl: Record<string, [number, number]> = {};
  for (const r of [...c, ...sn]) { const k = String(r.levelAtGuardian); byLvl[k] = byLvl[k] ?? [0, 0]; byLvl[k][0]++; if (r.won) byLvl[k][1]++; }
  console.log("win rate by level on meeting the guardian:", Object.entries(byLvl).sort().map(([k, [n, w]]) => `L${k}: ${Math.round(100 * w / n)}% (${n})`).join("  "));
  console.log("losses:", JSON.stringify(Object.entries(killers).sort((a, b) => b[1] - a[1])));
}
if (process.argv.includes("--probe")) {
  Object.assign(TUNING, { mazeSize: 17 });
  report("17, current enemies");
  Object.assign(TUNING, { spawnPlan: [
    { kind: "rat", min: 4, count: 2 }, { kind: "bat", min: 6, count: 1 }, { kind: "goblin", min: 8, count: 1 }, { kind: "skeleton", min: 11, count: 1 }], traps: 5, chests: 3, waveCap: 5 });
  report("17, light population");
}
