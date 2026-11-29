// Deterministic RNG so the same date yields the same dungeon on every device.

export function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(a: number) {
  let t = a >>> 0;
  return function () {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export class RNG {
  /** mulberry32 state, kept as a plain field so a run in progress can be saved and restored. */
  t: number;
  constructor(seed: number | string) {
    this.t = (typeof seed === "string" ? hashStr(seed) : seed >>> 0) >>> 0;
  }
  private r(): number {
    this.t = (this.t + 0x6d2b79f5) >>> 0;
    const t = this.t;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  static fromState(t: number): RNG {
    const r = new RNG(0);
    r.t = t >>> 0;
    return r;
  }
  next(): number {
    return this.r();
  }
  int(maxExclusive: number): number {
    return Math.floor(this.r() * maxExclusive);
  }
  range(min: number, maxInclusive: number): number {
    return min + Math.floor(this.r() * (maxInclusive - min + 1));
  }
  chance(p: number): boolean {
    return this.r() < p;
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.r() * arr.length)];
  }
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.r() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }
  sample<T>(arr: readonly T[], n: number): T[] {
    return this.shuffle(arr.slice()).slice(0, n);
  }
}

/** Stable per-tile hash for texture variation (cracks, moss, stains). */
export function tileHash(x: number, z: number, salt = 0): number {
  let h = (x * 374761393 + z * 668265263 + salt * 2147483647) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1);
}

export function dayNumber(key: string): number {
  const d = parseKey(key);
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}

export function prettyDate(key: string): string {
  const d = parseKey(key);
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric", year: "numeric" });
}