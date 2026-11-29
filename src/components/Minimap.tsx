import { useEffect, useRef } from "react";
import { CLASSES } from "../game/content";
import type { GameState } from "../game/engine";
import { idx } from "../game/maze";
import { TILE } from "../game/types";

export function Minimap({ s, version, onClose }: { s: GameState; version: number; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const accent = CLASSES[s.cls].accent;

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const cell = Math.max(6, Math.min(14, Math.floor(360 / s.w)));
    const pad = 8;
    const W = s.w * cell + pad * 2;
    const H = s.h * cell + pad * 2;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.width = `${W}px`;
    cv.style.height = `${H}px`;
    const c = cv.getContext("2d");
    if (!c) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    c.fillStyle = "#07090b";
    c.fillRect(0, 0, W, H);

    for (let z = 0; z < s.h; z++) {
      for (let x = 0; x < s.w; x++) {
        const i = idx(s.w, x, z);
        if (!s.seen[i]) continue;
        const t = s.tiles[i];
        const px = pad + x * cell;
        const pz = pad + z * cell;
        if (t === TILE.WALL) {
          c.fillStyle = "#1b2129";
          c.fillRect(px, pz, cell, cell);
          c.fillStyle = "#252d37";
          c.fillRect(px, pz, cell, 1);
        } else if (t === TILE.RUBBLE) {
          c.fillStyle = "#2a1512";
          c.fillRect(px, pz, cell, cell);
          c.fillStyle = "#7a2318";
          c.fillRect(px + 1, pz + 1, cell - 2, cell - 2);
        } else if (t === TILE.ENTRANCE) {
          c.fillStyle = "#39424c";
          c.fillRect(px, pz, cell, cell);
          c.fillStyle = "#ffd9a0";
          c.fillRect(px + 1, pz + 1, cell - 2, cell - 2);
        } else if (t === TILE.BRIDGE) {
          c.fillStyle = "#2b2140";
          c.fillRect(px, pz, cell, cell);
          c.fillStyle = "#a473ff";
          c.fillRect(px + 2, pz + 2, cell - 4, cell - 4);
        } else {
          c.fillStyle = "#0e1216";
          c.fillRect(px, pz, cell, cell);
          c.strokeStyle = "#161c23";
          c.lineWidth = 1;
          c.strokeRect(px + 0.5, pz + 0.5, cell - 1, cell - 1);
        }
      }
    }

    // hot collapse edge
    if (s.relicTaken) {
      for (let z = 0; z < s.h; z++) {
        for (let x = 0; x < s.w; x++) {
          const i = idx(s.w, x, z);
          if (!s.seen[i]) continue;
          const cd = s.collapseDist[i];
          if (cd < 0) continue;
          if (cd === s.collapseFrontier || cd === s.collapseFrontier + 1) {
            c.fillStyle = cd === s.collapseFrontier ? "rgba(255,106,61,0.85)" : "rgba(232,56,47,0.35)";
            c.fillRect(pad + x * cell + 1, pad + z * cell + 1, cell - 2, cell - 2);
          }
        }
      }
    }

    // the moving maze: tiles you remember wrongly, and the ones about to move
    c.strokeStyle = "rgba(201,160,112,0.9)";
    c.lineWidth = 1;
    for (const i of s.shifted) {
      if (!s.seen[i]) continue;
      const x = i % s.w, z = (i / s.w) | 0;
      c.setLineDash([2, 2]);
      c.strokeRect(pad + x * cell + 1.5, pad + z * cell + 1.5, cell - 3, cell - 3);
      c.setLineDash([]);
    }
    if (s.shift) {
      c.fillStyle = "rgba(255,180,87,0.55)";
      for (const i of [s.shift.close, s.shift.open]) {
        if (i < 0) continue;
        const x = i % s.w, z = (i / s.w) | 0;
        c.fillRect(pad + x * cell + 1, pad + z * cell + 1, cell - 2, cell - 2);
      }
    }

    // the Explorer's Survey: the way on, shown for a few turns
    if (s.surveyPath.length && s.turn <= s.surveyUntil) {
      c.fillStyle = "rgba(255,180,87,0.9)";
      s.surveyPath.forEach((i, k) => {
        if (k % 2) return;
        const x = i % s.w;
        const z = (i / s.w) | 0;
        c.fillRect(pad + x * cell + cell / 2 - 1.5, pad + z * cell + cell / 2 - 1.5, 3, 3);
      });
    }

    // points of interest
    const dot = (x: number, z: number, color: string, r = 0.32) => {
      const i = idx(s.w, x, z);
      if (!s.seen[i]) return;
      c.fillStyle = color;
      c.beginPath();
      c.arc(pad + x * cell + cell / 2, pad + z * cell + cell / 2, cell * r, 0, Math.PI * 2);
      c.fill();
    };
    for (const ch of s.chests) if (!ch.opened && s.tiles[idx(s.w, ch.x, ch.z)] !== TILE.WALL) dot(ch.x, ch.z, "#ffc94d");
    if (s.shrine && !s.shrine.used) dot(s.shrine.x, s.shrine.z, "#ff4632", 0.36);
    if (s.lever && !s.lever.pulled) dot(s.lever.x, s.lever.z, "#c8a6ff", 0.26);
    for (const tr of s.traps) if (tr.revealed) dot(tr.x, tr.z, tr.armed ? "#e8382f" : "#4a525c", 0.24);
    if (!s.relicTaken) dot(s.maze.relic.x, s.maze.relic.z, "#ffe9a8", 0.4);
    for (const e of s.enemies) {
      if (!e.alive || e.burrowed) continue;
      const d = Math.hypot(e.x - s.player.x, e.z - s.player.z);
      if (d > s.player.lantern + 1) continue;
      dot(e.x, e.z, "#ff5a4a", 0.3);
    }

    // player arrow
    const pxp = pad + s.player.x * cell + cell / 2;
    const pzp = pad + s.player.z * cell + cell / 2;
    c.save();
    c.translate(pxp, pzp);
    c.rotate((s.player.dir * Math.PI) / 2);
    c.fillStyle = accent;
    c.beginPath();
    c.moveTo(0, -cell * 0.62);
    c.lineTo(cell * 0.46, cell * 0.5);
    c.lineTo(0, cell * 0.24);
    c.lineTo(-cell * 0.46, cell * 0.5);
    c.closePath();
    c.fill();
    c.restore();

    c.strokeStyle = "rgba(107,118,131,0.35)";
    c.strokeRect(0.5, 0.5, W - 1, H - 1);
  }, [s, version, accent]);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/72 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="dd-panel dd-notch dd-pop max-h-full overflow-auto p-4 dd-scroll" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-baseline justify-between gap-6">
          <h3 className="font-display text-[16px] tracking-wide text-bone">What you have walked</h3>
          <span className="font-pixel text-[10px] text-stonelit">FREE — NO TURN SPENT</span>
        </div>
        <canvas ref={ref} className="block" style={{ imageRendering: "pixelated" }} />
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-stonelit">
          <Legend c={accent} label="you" />
          <Legend c="#ffd9a0" label="ladder out" />
          {s.surveyPath.length > 0 && s.turn <= s.surveyUntil && <Legend c="#ffb457" label="the way (survey)" />}
          {s.relicTaken && <Legend c="#c9a070" label="moved / about to move" />}
          <Legend c="#ffc94d" label="chest" />
          {s.shrine && !s.shrine.used && s.seen[idx(s.w, s.shrine.x, s.shrine.z)] === 1 && <Legend c="#ff4632" label="shrine" />}
          {s.lever && !s.lever.pulled && s.seen[idx(s.w, s.lever.x, s.lever.z)] === 1 && <Legend c="#c8a6ff" label="lever" />}
          <Legend c="#e8382f" label="hazard" />
          <Legend c="#ff6a3d" label="collapse" />
          <Legend c="#1b2129" label="wall — blank means unwalked" />
        </div>
        <button onClick={onClose} className="dd-btn mt-3 w-full px-3 py-2 font-pixel text-[11px] tracking-wider text-bone">
          CLOSE MAP · M
        </button>
      </div>
    </div>
  );
}

function Legend({ c, label }: { c: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i className="inline-block h-2.5 w-2.5" style={{ background: c }} />
      {label}
    </span>
  );
}