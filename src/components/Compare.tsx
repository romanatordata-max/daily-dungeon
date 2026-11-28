import { useEffect, useState } from "react";
import { play, type Bot } from "../game/bots";
import type { GameMode } from "../game/engine";
import { HI, PixPanel, PixTitle, rich } from "./pix";

/** One bot run, shrunk to what the chart needs. */
interface Run {
  won: boolean;
  turns: number;
}

const N = 120;
const KEY = (date: string, mode: GameMode) => `dd.crowd.v8.${mode === "gauntlet" ? "G:" : ""}${date}`;

function loadCached(date: string, mode: GameMode): Run[] | null {
  try {
    const raw = localStorage.getItem(KEY(date, mode));
    return raw ? (JSON.parse(raw) as Run[]) : null;
  } catch {
    return null;
  }
}

/** Run a crowd of bot delvers on today's maze, a few per frame, so the screen stays smooth. */
function useCrowd(date: string, mode: GameMode): Run[] | null {
  const [runs, setRuns] = useState<Run[] | null>(() => loadCached(date, mode));
  useEffect(() => {
    if (runs) return;
    let k = 0;
    let alive = true;
    const out: Run[] = [];
    const bots: Bot[] = ["careful", "greedy", "sneak"];
    const step = () => {
      if (!alive) return;
      for (let b = 0; b < 4 && k < N; b++, k++) {
        const r = play(date, bots[k % 3], k + 1, mode);
        out.push({ won: r.won, turns: r.turns });
      }
      if (k < N) window.setTimeout(step, 0);
      else {
        try {
          localStorage.setItem(KEY(date, mode), JSON.stringify(out));
        } catch {
          /* fine */
        }
        setRuns(out);
      }
    };
    const t = window.setTimeout(step, 250);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [date, mode, runs]);
  return runs;
}

/** Histogram of how today's crowd did, with you marked on it. */
export function Compare({ date, mode = "daily", won, turns, tone }: { date: string; mode?: GameMode; won: boolean; turns: number; tone: string }) {
  const runs = useCrowd(date, mode);

  if (!runs) {
    return (
      <PixPanel scale={2} className="mt-2.5">
        <p className="py-3 text-center font-mono text-[11px] text-[#8f9aa6]">
          <span className="dd-blink">▮</span> Asking the other delvers how they fared…
        </p>
      </PixPanel>
    );
  }

  const wins = runs.filter((r) => r.won).map((r) => r.turns);
  const fell = runs.length - wins.length;
  const faster = wins.length ? Math.round((100 * wins.filter((t) => t > turns).length) / wins.length) : 0;

  // A smooth curve of how many turns the escapes took (a kernel density estimate).
  const all = won ? [...wins, turns] : wins;
  const span = all.length ? Math.max(...all) - Math.min(...all) : 1;
  const lo = (all.length ? Math.min(...all) : 0) - Math.max(6, span * 0.12);
  const hi = (all.length ? Math.max(...all) : 1) + Math.max(6, span * 0.12);
  const bw = Math.max(4, span / 9);
  const W = 260;
  const H = 76;
  const STEPS = 64;
  const ys = Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = lo + ((hi - lo) * i) / STEPS;
    return wins.reduce((acc, w) => acc + Math.exp(-0.5 * ((t - w) / bw) ** 2), 0);
  });
  const peak = Math.max(1e-6, ...ys);
  const X = (t: number) => ((t - lo) / (hi - lo)) * W;
  const Y = (v: number) => H - 4 - (v / peak) * (H - 14);
  const pts = ys.map((v, i) => [(W * i) / STEPS, Y(v)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${W},${H - 4} L0,${H - 4} Z`;
  const youX = won ? X(turns) : -1;
  const youY = won ? Y(wins.reduce((acc, w) => acc + Math.exp(-0.5 * ((turns - w) / bw) ** 2), 0)) : 0;
  const ticks = [Math.ceil(lo + (hi - lo) * 0.1), Math.round((lo + hi) / 2), Math.floor(hi - (hi - lo) * 0.1)];

  return (
    <PixPanel scale={2} className="mt-2.5">
      <div className="text-center">
        <PixTitle color="#a9b4be">
          <span className="text-[9px]">HOW TODAY WENT FOR OTHERS</span>
        </PixTitle>
      </div>
      <div className="mt-2 flex items-end gap-2 px-1">
        <svg viewBox={`0 0 ${W} ${H + 12}`} className="min-w-0 flex-1" style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id="dd-crowd" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8f9ca6" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#8f9ca6" stopOpacity="0.05" />
            </linearGradient>
          </defs>
          <line x1="0" y1={H - 4} x2={W} y2={H - 4} stroke="#2c333b" strokeWidth="2" />
          <path d={area} fill="url(#dd-crowd)" />
          <path d={line} fill="none" stroke="#c8d2da" strokeWidth="2" strokeLinejoin="round" />
          {won && (
            <g>
              <line x1={youX} y1={youY} x2={youX} y2={H - 4} stroke={tone} strokeWidth="2" strokeDasharray="3 2" />
              <circle cx={youX} cy={youY} r="4.5" fill={tone} stroke="#07090c" strokeWidth="2" style={{ filter: `drop-shadow(0 0 5px ${tone})` }} />
              <text x={youX} y={Math.max(9, youY - 8)} textAnchor="middle" className="font-pixel" fontSize="8" fill={tone}>
                YOU
              </text>
            </g>
          )}
          {ticks.map((t) => (
            <text key={t} x={X(t)} y={H + 9} textAnchor="middle" className="font-pixel" fontSize="7" fill="#6b7683">
              {t}
            </text>
          ))}
        </svg>
        <div className="flex w-10 shrink-0 flex-col items-center justify-end pb-3">
          <span className="mb-0.5 font-pixel text-[7px]" style={{ color: !won ? tone : "#6b7683" }}>
            {!won ? "YOU" : fell}
          </span>
          <div
            className="w-6 border-2 border-[#07090c]"
            style={{
              height: `${Math.max(4, (fell / Math.max(1, runs.length)) * 60)}px`,
              background: !won ? tone : "#7a2a22",
              boxShadow: !won ? `0 0 10px ${tone}` : undefined,
            }}
          />
          <span className="mt-1 font-pixel text-[7px] text-[#6b7683]">FELL</span>
        </div>
      </div>
      <p className="mt-1 text-center font-pixel text-[7px] tracking-widest text-[#6b7683]">TURNS TO ESCAPE</p>
      <p className="mt-2 text-center font-mono text-[11px] leading-snug text-[#c8ced4]">
        {rich(`*${wins.length} of ${runs.length}* delvers escaped today.`, HI.bone)}{" "}
        {won ? rich(`You were faster than ^${faster}%^ of them.`) : (fell ? rich(`~${fell}~ fell, like you.`) : rich(`None of them fell. ~You did.~`))}
      </p>
      <p className="mt-1 text-center font-mono text-[9.5px] text-[#6b7683]">Practice crowd of bots on today's maze. Real players soon.</p>
    </PixPanel>
  );
}
