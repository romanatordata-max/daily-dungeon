// Your daily record, kept in this browser: first attempt of each day only. Powers streaks and sharing.

export interface DayResult {
  date: string;
  cls: string;
  won: boolean;
  turns: number;
}

const KEY = "dd.history.v1";

function load(): Record<string, DayResult> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

/** Record a finished run. Returns false if this date already has a result (practice reruns don't count). */
export function recordRun(r: DayResult): boolean {
  const all = load();
  if (all[r.date]) return false;
  all[r.date] = r;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* fine */
  }
  return true;
}

export function dayResult(date: string): DayResult | null {
  return load()[date] ?? null;
}

const dayIndex = (d: string) => Math.floor(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000);
const fromIndex = (i: number) => new Date(i * 86400000).toISOString().slice(0, 10);

/** Days in a row escaped, counting back from `date` (or from yesterday if today isn't played yet). */
export function streaks(date: string): { current: number; best: number; played: number; wins: number } {
  const all = load();
  const keys = Object.keys(all);
  let i = dayIndex(date);
  if (!all[date]) i -= 1;
  let current = 0;
  while (all[fromIndex(i)]?.won) {
    current++;
    i--;
  }
  let best = 0;
  let run = 0;
  for (const k of keys.sort()) {
    const prev = fromIndex(dayIndex(k) - 1);
    run = all[k].won ? (all[prev]?.won ? run + 1 : 1) : 0;
    best = Math.max(best, run);
  }
  return { current, best: Math.max(best, current), played: keys.length, wins: keys.filter((k) => all[k].won).length };
}

/** The day number: day 1 is launch day, 1 December 2026. */
export function dayNumber(date: string): number {
  return dayIndex(date) - dayIndex("2026-12-01") + 1;
}
