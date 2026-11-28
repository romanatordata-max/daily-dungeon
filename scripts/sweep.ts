import { play, TUNING } from "./sim";
const base = JSON.parse(JSON.stringify(TUNING));
const days = 160;
const dates = Array.from({ length: days }, (_, k) => new Date(Date.UTC(2026, 11, 1) + k * 86400000).toISOString().slice(0, 10));
const med = (a: number[], p = 0.5) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
const lighter = [
  { kind: "rat", min: 4, count: 2 },
  { kind: "bat", min: 6, count: 1 },
  { kind: "goblin", min: 8, count: 1 },
  { kind: "skeleton", min: 11, count: 1 },
];
const rows: any[] = [];
for (const size of [15, 17, 19, 23])
  for (const delay of [7, 10])
    for (const rate of [2, 3])
      for (const pop of ["full", "light"]) {
        Object.assign(TUNING, JSON.parse(JSON.stringify(base)), { mazeSize: size, collapseDelay: delay, collapseRate: rate });
        if (pop === "light") Object.assign(TUNING, { spawnPlan: lighter, traps: 5, chests: 3, waveCap: 5 });
        const c = dates.map((d) => play(d, "careful"));
        const g = dates.map((d) => play(d, "greedy"));
        const cw = c.filter((r) => r.won);
        rows.push({
          size, delay, rate, pop,
          carefulWin: Math.round((100 * cw.length) / days),
          greedyWin: Math.round((100 * g.filter((r) => r.won).length) / days),
          turnsMed: med(c.map((r) => r.turns)),
          turnsP90: med(c.map((r) => r.turns), 0.9),
          path: med(c.map((r) => r.pathLen)),
          gapMed: med(cw.map((r) => r.minGap)),
          collapseLoss: Math.round((100 * c.filter((r) => /collapse|stair/.test(r.cause)).length) / days),
          wizWin: Math.round((100 * c.filter((r) => r.cls === "wizard" && r.won).length) / c.filter((r) => r.cls === "wizard").length),
        });
      }
console.table(rows);
