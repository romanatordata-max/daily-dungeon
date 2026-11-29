// Save and continue for endless runs: the run, and (mid-floor) the whole floor exactly as you left it.
import { bumpIds, type GameState } from "./engine";
import { RNG } from "./rng";

const KEY = "oldmaw.endless.save.v1";

function replacer(_k: string, v: unknown) {
  if (v instanceof Uint8Array) return { __ta: "u8", d: Array.from(v) };
  if (v instanceof Int32Array) return { __ta: "i32", d: Array.from(v) };
  if (v instanceof RNG) return { __rng: v.t };
  return v;
}

function reviver(_k: string, v: unknown) {
  if (v && typeof v === "object") {
    const o = v as { __ta?: string; d?: number[]; __rng?: number };
    if (o.__ta === "u8") return Uint8Array.from(o.d!);
    if (o.__ta === "i32") return Int32Array.from(o.d!);
    if (typeof o.__rng === "number") return RNG.fromState(o.__rng);
  }
  return v;
}

export function serializeGame(s: GameState): string {
  const openChestId = s.openChest ? s.openChest.id : null;
  return JSON.stringify({ ...s, openChest: null, sounds: [], floats: [], maw: { ...s.maw, caption: null }, _openChestId: openChestId }, replacer);
}

export function restoreGame(json: string): GameState {
  const s = JSON.parse(json, reviver) as GameState & { _openChestId: number | null };
  // a few things share one object in a live game; re-link them
  s.collapseDist = s.maze.distFromRelic;
  s.openChest = s._openChestId !== null ? s.chests.find((c) => c.id === s._openChestId) ?? null : null;
  let top = 0;
  for (const e of s.enemies) top = Math.max(top, e.id);
  for (const c of s.chests) top = Math.max(top, c.id);
  for (const t of s.traps) top = Math.max(top, t.id);
  for (const i of s.items) if (i) top = Math.max(top, i.uid);
  for (const l of s.log) top = Math.max(top, l.id);
  bumpIds(top + 10);
  return s;
}

export interface SavedRun<R> {
  run: R;
  /** "play" = mid-floor (game holds the floor), "between" = at the pedlar. */
  where: "play" | "between";
  game?: string;
  between?: { choices: unknown; nextTheme: string };
  savedAt: number;
}

export function saveRun<R>(data: Omit<SavedRun<R>, "savedAt">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
  } catch {
    /* storage full or blocked: nothing to do */
  }
}

export function loadRun<R>(): SavedRun<R> | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SavedRun<R>) : null;
  } catch {
    return null;
  }
}

export function clearRun() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* fine */
  }
}
