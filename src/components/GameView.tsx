import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { sfx } from "../audio/sfx";
import { CLASSES, DIRS, DIR_NAMES, ITEMS } from "../game/content";
import {
  attack,
  bridge,
  closeChest,
  closeShrine,
  takeBargain,
  createGame,
  movePlayer,
  takeFromChest,
  turnPlayer,
  useAbility,
  useItem,
  waitTurn,
  type GameState,
  type GameMode,
  type EndlessOpts,
  THEMES,
  type MoveKind,
  nextLevelXp,
  xpToLevel,
} from "../game/engine";
import { idx } from "../game/maze";
import { TUNING } from "../game/tuning";
import { MawText } from "./MawText";
import { HeldWeapon, WH, WW, W_FIST } from "./HeldWeapon";
import { awardRun, equippedSkin, type ProfAward } from "../game/proficiency";
import { dayResult, recordRun, runKey } from "../game/history";
import { Renderer, floorVariant, type Cam } from "../game/renderer";
import { TILE, type ClassId } from "../game/types";
import { ChestModal } from "./ChestModal";
import { ShrineModal } from "./ShrineModal";
import { track } from "../analytics";
import { DAILY_WIN_BONES, GAUNTLET_WIN_BONES, SNATCH_BONES, earnBones } from "../game/bones";
import { MODS } from "../game/weekly";
import { EndScreen } from "./EndScreen";
import {
  IconArrow,
  IconEye,
  IconShield,
  IconExit,
  IconFlame,
  IconHeart,
  IconHourglass,
  IconLantern,
  IconMap,
  IconMute,
  IconRelic,
  IconSound,
  IconSword,
  IconTurn,
  IconWait,
} from "./Icons";
import { Minimap } from "./Minimap";
import { getTurnMode, setTurnMode, type TurnMode } from "../game/prefs";
import { ABILITY_ICONS, BRIDGE_ICON, ITEM_ICONS, PixIcon, PixPanel, PixSlot, PixTitle, WAIT_ICON, WEAPON_ICONS, rich } from "./pix";

interface Snap {
  hp: number;
  kills: number;
  turn: number;
  relic: boolean;
  x: number;
  z: number;
  frontier: number;
  chests: number;
  status: string;
  trap: number;
}

const snap = (s: GameState): Snap => ({
  hp: s.player.hp,
  kills: s.stats.kills,
  turn: s.turn,
  relic: s.relicTaken,
  x: s.player.x,
  z: s.player.z,
  frontier: s.collapseFrontier,
  chests: s.stats.chests,
  status: s.status,
  trap: s.traps.filter((t) => t.armed).length,
});

export function GameView({
  dateKey,
  cls,
  runId,
  mode = "daily",
  endless,
  restore,
  onFloorDone,
  onAutosave,
  onSaveQuit,
  onTitle,
  onTrophies,
  onVictory,
  soundOn,
  onToggleSound,
}: {
  dateKey: string;
  cls: ClassId;
  runId: number;
  mode?: GameMode;
  endless?: EndlessOpts;
  /** Endless runs: a saved floor to pick up exactly where it was left. */
  restore?: GameState;
  onAutosave?: (s: GameState) => void;
  onSaveQuit?: (s: GameState) => void;
  /** Endless runs: called once the floor is over (won = down the shaft, lost = the run ends). */
  onFloorDone?: (s: GameState) => void;
  onTitle: () => void;
  onTrophies: () => void;
  onVictory: (s: GameState) => void;
  soundOn: boolean;
  onToggleSound: () => void;
}) {
  const [, force] = useReducer((n: number) => n + 1, 0);
  const gameRef = useRef<GameState | null>(null);
  if (!gameRef.current || gameRef.current.dateKey !== dateKey || (gameRef.current as GameState & { _run?: number })._run !== runId) {
    const g = (restore ?? createGame(dateKey, cls, mode, endless)) as GameState & { _run?: number };
    g._run = runId;
    gameRef.current = g;
  }
  const s = gameRef.current;

  // endless runs: save the floor as it stands if the page is hidden or closed (phones kill tabs)
  useEffect(() => {
    if (mode !== "endless" || !onAutosave) return;
    const save = () => {
      const g = gameRef.current;
      if (g && g.status === "playing") onAutosave(g);
    };
    const vis = () => document.hidden && save();
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [mode, onAutosave]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const pulseRef = useRef<HTMLDivElement | null>(null);
  const collapseRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const viewRef = useRef({ x: s.player.x + 0.5, z: s.player.z + 0.5, tx: s.player.x + 0.5, tz: s.player.z + 0.5, yaw: (s.player.dir * Math.PI) / 2, tyaw: (s.player.dir * Math.PI) / 2, bob: 0 });
  const dirAccum = useRef(s.player.dir);
  const [showMap, setShowMap] = useState(false);
  // touch controls: "swipe" (gestures on the view + action buttons) or "pad" (on-screen d-pad)
  const [controls, setControls] = useState<"swipe" | "pad">(() => {
    try {
      const saved = localStorage.getItem("dd.controls");
      if (saved === "swipe" || saved === "pad") return saved;
    } catch {
      /* storage unavailable */
    }
    return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches ? "swipe" : "pad";
  });
  const setControlMode = (m: "swipe" | "pad") => {
    setControls(m);
    try {
      localStorage.setItem("dd.controls", m);
    } catch {
      /* storage unavailable */
    }
  };
  const swipeRef = useRef<{ x: number; y: number; id: number } | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [paused, setPaused] = useState(false);
  const heldRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const strikeAt = useRef(-1e9);
  const castAt = useRef(-1e9);
  const skin = useMemo(() => equippedSkin(cls), [cls]);
  const [prof, setProf] = useState<ProfAward | null>(null);
  const [bonesGot, setBonesGot] = useState(0);
  // Only the first run of a day earns anything (trophy, proficiency, streak). Later runs are practice.
  const firstAttempt = useRef(!dayResult(runKey(dateKey, mode)));
  const [turnMode, setTurnModeState] = useState<TurnMode>(getTurnMode);
  // a floor with a twist opens on a card that says what it is
  const [modCard, setModCard] = useState(() => mode === "endless" && !restore && !!s.mod && s.turn === 0);
  const modCardRef = useRef(modCard);
  modCardRef.current = modCard;
  const pausedRef = useRef(false);
  pausedRef.current = paused || confirmQuit || modCard;
  const reported = useRef(false);

  const def = CLASSES[s.cls];
  const accent = def.accent;

  // ------------------------------------------------------------- actions
  const sync = useCallback(
    (b: Snap, cue: string = "hit") => {
      const g = gameRef.current!;
      const v = viewRef.current;
      v.tx = g.player.x + 0.5;
      v.tz = g.player.z + 0.5;

      if (g.status === "won") sfx.play("win");
      else if (g.status === "lost") sfx.play("lose");
      else if (g.player.hp < b.hp) sfx.play("hurt");
      else if (g.traps.filter((t) => t.armed).length < b.trap && g.turn !== b.turn) sfx.play("trap");
      else if (g.stats.kills > b.kills) sfx.play("kill");
      else if (!b.relic && g.relicTaken) sfx.play("relic");
      else if (g.stats.chests > b.chests) sfx.play("pickup");
      else if (g.collapseFrontier > b.frontier) sfx.play("collapse");
      else if (g.player.x !== b.x || g.player.z !== b.z) sfx.play(floorVariant(g.player.x, g.player.z) === 3 ? "splash" : "step");
      else if (g.turn === b.turn) sfx.play("bump");
      else if (cue !== "none") sfx.play(cue as Parameters<typeof sfx.play>[0]);
      // sounds the turn made, placed where they happened relative to where you're facing
      const fwd = DIRS[g.player.dir];
      for (const e of g.sounds) {
        const dx = e.x - g.player.x;
        const dz = e.z - g.player.z;
        const side = dx * -fwd.z + dz * fwd.x; // + = to your right
        const dist = Math.hypot(dx, dz);
        if (e.cue === "maw" && g.maw.caption) sfx.mawSpeak(g.maw.caption.text);
        else sfx.play(e.cue as Parameters<typeof sfx.play>[0], dist > 0 ? Math.max(-1, Math.min(1, side / 3)) : 0, dist);
      }
      g.sounds.length = 0;
      force();
    },
    []
  );

  const doMove = useCallback(
    (k: MoveKind) => {
      const g = gameRef.current!;
      if (g.status !== "playing" || g.openChest) return;
      const b = snap(g);
      movePlayer(g, k);
      sync(b);
    },
    [sync]
  );

  const doTurn = useCallback((d: number) => {
    const g = gameRef.current!;
    if (g.status !== "playing" || g.openChest) return;
    turnPlayer(g, d);
    dirAccum.current += d;
    viewRef.current.tyaw = (dirAccum.current * Math.PI) / 2;
    sfx.play("turn");
    force();
  }, []);

  const doAttack = useCallback(() => {
    const g = gameRef.current!;
    if (g.status !== "playing" || g.openChest) return;
    const b = snap(g);
    const before = g.openChest;
    strikeAt.current = performance.now();
    attack(g);
    if (g.openChest && !before) {
      force();
      return;
    }
    sync(b, "hit");
  }, [sync]);

  const doAbility = useCallback(() => {
    const g = gameRef.current!;
    if (g.status !== "playing" || g.openChest) return;
    const b = snap(g);
    const ok = useAbility(g);
    if (ok) castAt.current = performance.now();
    sync(b, "none");
  }, [sync]);

  const doBridge = useCallback(() => {
    const g = gameRef.current!;
    if (g.status !== "playing" || g.openChest) return;
    const b = snap(g);
    if (bridge(g)) sfx.play("ability");
    sync(b, "none");
  }, [sync]);

  const doWait = useCallback(() => {
    const g = gameRef.current!;
    if (g.status !== "playing" || g.openChest) return;
    const b = snap(g);
    waitTurn(g);
    sync(b, "ui");
  }, [sync]);

  const doItem = useCallback(
    (slot: number) => {
      const g = gameRef.current!;
      if (g.status !== "playing" || g.openChest) return;
      const b = snap(g);
      useItem(g, slot);
      sync(b, "none");
    },
    [sync]
  );

  // ------------------------------------------------------------- keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const g = gameRef.current!;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (modCardRef.current) {
        if (k === "enter" || k === " " || k === "escape") {
          setModCard(false);
          e.preventDefault();
        }
        return;
      }
      if (pausedRef.current) {
        if (k === "escape") {
          setPaused(false);
          setConfirmQuit(false);
          e.preventDefault();
        }
        return;
      }
      if (g.openShrine) {
        if (k === "escape") {
          closeShrine(g);
          force();
        } else if ((k === "1" || k === "2") && g.shrine) {
          const b = snap(g);
          takeBargain(g, g.shrine.offers[parseInt(k, 10) - 1]);
          sync(b);
        }
        e.preventDefault();
        return;
      }
      const chest = g.openChest;
      if (chest) {
        if (k === "escape") {
          closeChest(g);
          force();
        } else if (k >= "1" && k <= "3") {
          const pick = chest.choices[parseInt(k, 10) - 1];
          if (pick) {
            const b = snap(g);
            takeFromChest(g, pick);
            sync(b);
          }
        }
        e.preventDefault();
        return;
      }
      const handled = [
        "w", "a", "s", "d", "q", "e", "r", "f", "m", " ",
        "arrowup", "arrowdown", "arrowleft", "arrowright", "escape",
        "1", "2", "3",
      ];
      if (handled.includes(k)) e.preventDefault();
      switch (k) {
        case "w":
        case "arrowup":
          doMove("forward");
          break;
        case "s":
        case "arrowdown":
          doMove("back");
          break;
        case "a":
          doMove("left");
          break;
        case "d":
          doMove("right");
          break;
        case "q":
        case "arrowleft":
          doTurn(-1);
          break;
        case "e":
        case "arrowright":
          doTurn(1);
          break;
        case " ":
          doAttack();
          break;
        case "f":
          doAbility();
          break;
        case "r":
          doWait();
          break;
        case "m":
          setShowMap((v) => !v);
          sfx.play("ui");
          break;
        case "escape":
          setShowMap((open) => {
            if (!open) setPaused(true);
            return false;
          });
          break;
        default:
          if (k >= "1" && k <= "3") doItem(parseInt(k, 10) - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doMove, doTurn, doAttack, doAbility, doBridge, doWait, doItem, sync]);

  // ------------------------------------------------------------- swipe gestures
  // up = forward, down = back, left/right = turn. Taps do nothing (actions have buttons).
  const SWIPE_MIN = 28; // CSS px
  const onSwipeStart = (e: RPointerEvent) => {
    swipeRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onSwipeEnd = (e: RPointerEvent) => {
    const st = swipeRef.current;
    swipeRef.current = null;
    if (!st || st.id !== e.pointerId) return;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
    if (Math.abs(dy) >= Math.abs(dx)) doMove(dy < 0 ? "forward" : "back");
    else doTurn((dx < 0 ? -1 : 1) * (turnMode === "inverted" ? -1 : 1));
  };

  // Old Maw greeting you on a new floor: say it once the screen has faded up
  useEffect(() => {
    const g = gameRef.current;
    if (!g) return;
    const hello = g.sounds.find((e) => e.cue === "maw");
    g.sounds.length = 0;
    if (!hello || !g.maw.caption) return;
    const text = g.maw.caption.text;
    const t = window.setTimeout(() => sfx.mawSpeak(text), 1500);
    return () => window.clearTimeout(t);
  }, [runId]);

  // ------------------------------------------------------------- ?debug&trailer hides the HUD for capture; ?debug&fps shows frame rate
  const trailer = useMemo(() => /[?&]debug\b/.test(window.location.search) && /[?&]trailer\b/.test(window.location.search), []);
  const showFps = useMemo(() => /[?&]debug\b/.test(window.location.search) && /[?&]fps\b/.test(window.location.search), []);
  const fpsRef = useRef<HTMLDivElement | null>(null);

  // ------------------------------------------------------------- debug hook (?debug only)
  useEffect(() => {
    if (!/[?&]debug\b/.test(window.location.search)) return;
    (window as unknown as { __dd: unknown }).__dd = {
      game: () => gameRef.current,
      teleport: (x: number, z: number, dir: number) => {
        const g = gameRef.current!;
        g.player.x = x;
        g.player.z = z;
        g.player.dir = dir;
        dirAccum.current = dir;
        const yaw = (dir * Math.PI) / 2;
        viewRef.current = { x: x + 0.5, z: z + 0.5, tx: x + 0.5, tz: z + 0.5, yaw, tyaw: yaw, bob: 0 };
        force();
      },
    };
  }, []);

  // ------------------------------------------------------------- render loop
  useEffect(() => {
    const cv = canvasRef.current;
    const wrap = wrapRef.current;
    if (!cv || !wrap) return;
    const ctx = cv.getContext("2d", { alpha: false });
    if (!ctx) return;
    const renderer = new Renderer(ctx);
    rendererRef.current = renderer;

    let scale = 0.34;
    // Slow phones step down to fewer internal rows rather than stutter (once a step, never back up).
    const LADDER = [200, 160, 130];
    let rung = 0;
    let slowFor = 0;
    let avg = 1 / 60;
    let fpsShown = 0;
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const cw = Math.max(240, r.width);
      const ch = Math.max(200, r.height);
      // 200 internal rows, matching the pixel raycaster build
      scale = Math.max(0.1, Math.min(0.6, LADDER[rung] / ch));
      const iw = Math.round(cw * scale);
      const ih = Math.round(ch * scale);
      cv.width = iw;
      cv.height = ih;
      cv.style.width = `${cw}px`;
      cv.style.height = `${ch}px`;
      ctx.imageSmoothingEnabled = false;
      renderer.resize(iw, ih);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let raf = 0;
    let last = performance.now();
    const cam: Cam = { x: 0, z: 0, yaw: 0, y: 0.55, roll: 0, shakeX: 0, shakeY: 0 };

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const g = gameRef.current;
      if (!g) return;
      const raw = (t - last) / 1000;
      const dt = Math.min(0.05, raw);
      last = t;
      // frame-rate watch: ignore hitches from tab switches, react to a steady slump
      if (raw < 0.25) {
        avg += (raw - avg) * 0.05;
        if (!document.hidden && avg > 1 / 38 && rung < LADDER.length - 1) {
          slowFor += raw;
          if (slowFor > 2.5) {
            rung++;
            slowFor = 0;
            avg = 1 / 50;
            resize();
            track("perf_step_down", { rows: LADDER[rung] });
          }
        } else slowFor = Math.max(0, slowFor - raw);
      }
      if (fpsRef.current && t - fpsShown > 400) {
        fpsShown = t;
        fpsRef.current.textContent = `${Math.round(1 / avg)} fps · ${LADDER[rung]} rows`;
      }
      const v = viewRef.current;
      const k = 1 - Math.exp(-dt / 0.042);
      v.x += (v.tx - v.x) * k;
      v.z += (v.tz - v.z) * k;
      v.yaw += (v.tyaw - v.yaw) * (1 - Math.exp(-dt / 0.038));

      const moving = Math.hypot(v.tx - v.x, v.tz - v.z);
      v.bob += dt * (moving > 0.02 ? 15 : 2.2);

      g.fx.shake *= Math.exp(-dt * 6.5);
      g.fx.hurt *= Math.exp(-dt * 3.2);
      g.fx.pickup *= Math.exp(-dt * 3.4);
      g.fx.collapsePulse *= Math.exp(-dt * 2.2);
      for (const e of g.enemies) {
        e.hitFlash *= Math.exp(-dt * 8);
        e.lunge *= Math.exp(-dt * 6);
      }

      // sit toward the back of the tile (forward is (sin yaw, -cos yaw))
      cam.x = v.x - Math.sin(v.yaw) * TUNING.camBack;
      cam.z = v.z + Math.cos(v.yaw) * TUNING.camBack;
      cam.yaw = v.yaw;
      cam.y = 0.55 + Math.sin(v.bob) * (moving > 0.02 ? 0.022 : 0.005);
      const sh = g.fx.shake;
      cam.shakeX = (Math.random() - 0.5) * sh * renderer.H * 0.05;
      cam.shakeY = (Math.random() - 0.5) * sh * renderer.H * 0.05;

      renderer.render(g, cam, t / 1000, dt);

      // The weapon in hand, low in the bottom-right (The Quest).
      const held = heldRef.current;
      if (held) {
        const walking = moving > 0.02;
        const bottomH = bottomRef.current ? bottomRef.current.offsetHeight : 0;
        const viewH = wrapRef.current ? wrapRef.current.clientHeight : 800;
        const viewW = wrapRef.current ? wrapRef.current.clientWidth : 400;
        const k = viewH / 300; // screen px per fine art px (the sprite itself sits on a coarser grid, see GRID)

        // weapon: the fist sits just below the top of the button area, the blade leans in
        const bx = Math.sin(v.bob * 0.5) * (walking ? 4 : 1);
        const by = Math.abs(Math.cos(v.bob * 0.5)) * (walking ? 6 : 0) + Math.sin(t / 800) * 1.5 + Math.min(1, g.fx.hurt) * 12;
        const sp = Math.min(1, (t - strikeAt.current) / 280);
        const sw = sp < 1 ? Math.sin(sp * Math.PI) : 0;
        const cp = Math.min(1, (t - castAt.current) / 420);
        const cw = cp < 1 ? Math.sin(cp * Math.PI) : 0;
        let tx = bx, ty = by, rot = -9;
        if (g.cls === "rogue") { ty -= sw * 40; tx -= sw * 22; rot += sw * 6; }
        else if (g.cls === "explorer") { rot -= sw * 26; tx -= sw * 30; ty -= sw * 16; }
        else if (g.cls === "wizard") { ty -= sw * 18 + cw * 30; tx -= sw * 12; rot -= sw * 8; }
        else { rot -= sw * 34; tx -= sw * 40; ty -= sw * 18; }
        // the fist sits at the very bottom-right edge (QUEST); only the weapon rises into view
        const fx = viewW * 0.86 + tx;
        const fy = viewH + 2 * k + ty;
        held.style.width = `${WW * k}px`;
        held.style.height = `${WH * k}px`;
        held.style.transformOrigin = `${W_FIST.x * k}px ${W_FIST.y * k}px`;
        held.style.transform = `translate(${(fx - W_FIST.x * k).toFixed(1)}px, ${(fy - W_FIST.y * k).toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;
        held.style.filter = cw > 0 ? `brightness(${(1 + cw * 0.9).toFixed(2)})` : "";

      }

      // the Keeper's hum and the heartbeat, every frame
      if (g.status === "playing") {
        const kp = g.enemies.find((e) => e.alive && e.kind === "keeper");
        if (kp) {
          const fwd = DIRS[g.player.dir];
          const dx = kp.x - g.player.x, dz = kp.z - g.player.z;
          sfx.setKeeper(Math.hypot(dx, dz), (dx * -fwd.z + dz * fwd.x) / 3);
        } else sfx.setKeeper(null);
        const gapNow = g.relicTaken && g.collapseFrontier >= 0 ? g.collapseDist[idx(g.w, g.player.x, g.player.z)] - g.collapseFrontier : 99;
        const kd = kp ? Math.hypot(kp.x - g.player.x, kp.z - g.player.z) : 99;
        const urg = Math.max(gapNow <= 5 ? (6 - gapNow) / 5 : 0, kd <= 4 ? (5 - kd) / 4 : 0, g.player.hp <= g.player.maxHp * 0.25 ? 0.4 : 0);
        sfx.setHeart(urg);
      } else {
        sfx.setKeeper(null);
        sfx.setHeart(0);
      }

      if (flashRef.current) flashRef.current.style.opacity = Math.min(0.85, g.fx.hurt).toFixed(3);
      if (pulseRef.current) pulseRef.current.style.opacity = (g.fx.pickup * 0.5).toFixed(3);
      if (collapseRef.current) collapseRef.current.style.opacity = Math.min(0.7, g.fx.collapsePulse * 0.8).toFixed(3);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);


  // Proficiency: awarded once when a run ends (only the first attempt of a day earns).
  useEffect(() => {
    if (s.status !== "playing" && s.mode === "endless") {
      if (!reported.current) {
        reported.current = true;
        window.setTimeout(() => {
          // the app carries Old Maw's parting line over the fade, so hand it over cleanly
          const line = s.maw.caption;
          if (s.status === "won") {
            s.maw.caption = null;
            force();
          }
          onFloorDone?.(Object.assign(s, { _parting: line?.text ?? null }));
        }, s.status === "won" ? 1900 : 1600);
      }
      return;
    }
    if (s.status !== "playing" && !prof) {
      const rk = runKey(s.dateKey, s.mode);
      track("run_end", { mode: s.mode, hero: s.cls, date: s.dateKey, won: s.status === "won", snatched: !!s.stats.snatched, cause: s.status === "won" ? null : s.cause, turns: s.turn, kills: s.stats.kills, chests: s.stats.chests, first_attempt: firstAttempt.current });
      recordRun({ date: rk, cls: s.cls, won: s.status === "won", turns: s.turn });
      setProf(awardRun(rk, s.cls, s.player.xp, s.status === "won"));
      if (s.status === "won" && firstAttempt.current) {
        const got = earnBones((s.mode === "gauntlet" ? GAUNTLET_WIN_BONES : DAILY_WIN_BONES) + (s.stats.snatched ? SNATCH_BONES : 0), rk);
        setBonesGot(got);
        if (got) track("bones_earned", { mode: s.mode, bones: got });
      } else setBonesGot(0);
    }
  }, [s, s.status, prof]);

  // ------------------------------------------------------------- side effects
  useEffect(() => {
    sfx.setIntensity(s.relicTaken ? 1 : 0);
    sfx.setScene(s.status === "playing" ? "dungeon" : "menu");
  }, [s.relicTaken, s.turn, s.status]);

  useEffect(() => {
    if (s.status === "won" && !reported.current) {
      reported.current = true;
      if (firstAttempt.current && s.mode === "daily") onVictory(s);
    }
  }, [s, s.status, onVictory]);

  useEffect(() => {
    if (s.openChest) sfx.play("chest");
  }, [s.openChest]);

  // ------------------------------------------------------------- derived
  const pi = idx(s.w, s.player.x, s.player.z);
  const playerCollapseDist = s.collapseDist[pi];
  const gap = s.relicTaken ? Math.max(0, playerCollapseDist - s.collapseFrontier) : 0;
  const totalRun = Math.max(1, s.collapseDist[idx(s.w, s.maze.entrance.x, s.maze.entrance.z)]);
  const gapPct = Math.max(0, Math.min(1, gap / totalRun));
  const hpPct = Math.max(0, s.player.hp / s.player.maxHp);
  const facingRubble = useMemo(() => {
    const d = [
      { x: 0, z: -1 },
      { x: 1, z: 0 },
      { x: 0, z: 1 },
      { x: -1, z: 0 },
    ][s.player.dir];
    const x = s.player.x + d.x;
    const z = s.player.z + d.z;
    if (x < 0 || z < 0 || x >= s.w || z >= s.h) return false;
    return s.tiles[idx(s.w, x, z)] === TILE.RUBBLE;
  }, [s, s.player.x, s.player.z, s.player.dir, s.turn]);

  const gapColor = gap > 8 ? "#79c25e" : gap > 4 ? "#ffb457" : "#e8382f";
  // Old Maw speaks only through the centre caption; his lines stay in the log for the end screen.
  const logTail = s.log.filter((l) => l.tone !== "maw").slice(-4);

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-void select-none" style={{ ["--accent" as string]: accent }}>
      <canvas
        ref={canvasRef}
        className="absolute inset-0"
        style={{ imageRendering: "pixelated", touchAction: "none" }}
        onPointerDown={onSwipeStart}
        onPointerUp={onSwipeEnd}
        onPointerCancel={() => (swipeRef.current = null)}
      />
      <div className="pointer-events-none absolute inset-0 dd-scan opacity-55" />
      <div className="pointer-events-none absolute inset-0 dd-vignette" />
      <div className="pointer-events-none absolute inset-0 dd-grain" />
      <div
        ref={flashRef}
        className="pointer-events-none absolute inset-0 opacity-0"
        style={{ background: "radial-gradient(ellipse at 50% 55%, rgba(232,56,47,0.15), rgba(232,56,47,0.62) 100%)" }}
      />
      <div
        ref={collapseRef}
        className="pointer-events-none absolute inset-0 opacity-0"
        style={{ background: "radial-gradient(ellipse at 50% 100%, rgba(255,106,61,0.4), transparent 62%)" }}
      />
      <div
        ref={pulseRef}
        className="pointer-events-none absolute inset-0 opacity-0"
        style={{ background: `radial-gradient(ellipse at 50% 70%, ${accent}44, transparent 60%)` }}
      />

      {/* ---------------- top bar ---------------- */}
      {showFps && <div ref={fpsRef} className="pointer-events-none absolute right-2 top-16 z-50 bg-black/70 px-2 py-0.5 font-mono text-[11px] text-[#9fd8ff]" />}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2 sm:p-3" style={trailer ? { opacity: 0 } : undefined}>
        <div className="flex items-start justify-between gap-2">
          {/* vitals: portrait, a fat HP bar with the number inside, and the XP bar under it */}
          {(() => {
            const need = nextLevelXp(s);
            const prev = s.player.level >= 2 ? xpToLevel(s.mode, s.player.level - 1) ?? 0 : 0;
            const xpPct = need === null ? 1 : Math.max(0, Math.min(1, (s.player.xp - prev) / (need - prev)));
            const hpFill =
              hpPct > 0.5 ? "linear-gradient(180deg,#ff6a5c 0%,#e8382f 45%,#9c2219 100%)" : hpPct > 0.25 ? "linear-gradient(180deg,#ffd07a 0%,#ffb457 45%,#a86a1c 100%)" : "linear-gradient(180deg,#ff6a5c 0%,#ff3b30 45%,#7a1610 100%)";
            return (
              <div className="pointer-events-auto flex items-start gap-2">
                {/* compass: the rose turns as you do; the letter under the pointer is the way you face */}
                <span className="pointer-events-none" title={`facing ${DIR_NAMES[s.player.dir]}`} aria-label={`facing ${DIR_NAMES[s.player.dir]}`}>
                  <PixSlot size={54} ring={accent}>
                    <span
                      className="absolute left-1/2 top-[4px] h-0 w-0 -translate-x-1/2"
                      style={{ borderLeft: "4px solid transparent", borderRight: "4px solid transparent", borderTop: "6px solid #ffb457", filter: "drop-shadow(0 1px 0 #000)" }}
                    />
                    <span className="absolute inset-[7px] transition-transform duration-200 ease-out" style={{ transform: `rotate(${-dirAccum.current * 90}deg)` }}>
                      {(["N", "E", "S", "W"] as const).map((d, i) => (
                        <span
                          key={d}
                          className="absolute left-1/2 top-1/2 font-pixel text-[10px] leading-none"
                          style={{
                            transform: `translate(-50%, -50%) rotate(${i * 90}deg) translateY(-13px) rotate(${-i * 90 + dirAccum.current * 90}deg)`,
                            color: d === "N" ? "#ff6a5c" : i === s.player.dir ? "#efe3c8" : "#6b7683",
                            textShadow: "1px 1px 0 #000",
                          }}
                        >
                          {d}
                        </span>
                      ))}
                      <span className="absolute left-1/2 top-1/2 h-[3px] w-[3px] -translate-x-1/2 -translate-y-1/2 bg-[#8f9aa6]" />
                    </span>
                  </PixSlot>
                </span>
                <div className="w-[172px] sm:w-[210px]">
                  {/* HP */}
                  <div
                    className="relative h-[22px] w-full border-2 border-black bg-[#1a0c0b]"
                    style={{ boxShadow: "0 0 0 1px #5a4a40, 0 2px 0 #000" }}
                    title="health"
                  >
                    <div
                      className="absolute inset-y-0 left-0 transition-[width] duration-300 ease-out"
                      style={{ width: `${hpPct * 100}%`, background: hpFill, boxShadow: hpPct < 0.3 ? "0 0 10px #e8382f" : undefined }}
                    />
                    <div className="absolute inset-x-0 top-0 h-[3px] bg-white/20" />
                    <div className="absolute inset-0 flex items-center justify-between px-1.5">
                      <IconHeart className="h-3.5 w-3.5 text-bone drop-shadow-[0_1px_0_#000]" />
                      <span className="font-pixel text-[11px] tracking-wider text-bone" style={{ textShadow: "1px 1px 0 #000, -1px 0 0 #000, 0 -1px 0 #000" }}>
                        {s.player.hp}
                        <span className="text-bone/70">/{s.player.maxHp}</span>
                      </span>
                    </div>
                  </div>
                  {/* XP */}
                  <div
                    className="relative mt-1 h-[16px] w-[86%] border-2 border-black bg-[#0a1220]"
                    style={{ boxShadow: "0 0 0 1px #3a4a5a, 0 2px 0 #000" }}
                    title={need === null ? "max level" : `${s.player.xp} / ${need} XP`}
                  >
                    <div
                      className="absolute inset-y-0 left-0 transition-[width] duration-300 ease-out"
                      style={{ width: `${xpPct * 100}%`, background: "linear-gradient(180deg,#9fd8ff 0%,#59a5ff 45%,#24538f 100%)" }}
                    />
                    <div className="absolute inset-x-0 top-0 h-[2px] bg-white/20" />
                    <div className="absolute inset-0 flex items-center justify-between px-1.5" style={{ textShadow: "1px 1px 0 #000, -1px 0 0 #000, 0 -1px 0 #000" }}>
                      <span className="font-pixel text-[9px] tracking-widest text-bone">LV {s.player.level}</span>
                      <span className="font-pixel text-[8px] tracking-wider text-bone/75">{need === null ? "MAX" : `${s.player.xp}/${need}`}</span>
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <Chip icon={<IconLantern className="h-3 w-3" />} label={`${s.player.lantern}`} tone="#ffb457" title="lantern radius" />
                    <Chip icon={<IconSword className="h-3 w-3" />} label={`${s.player.dmg}`} tone="#b8c4d0" title="damage" />
                    {s.mode === "endless" && <Chip icon={<span className="font-pixel text-[9px] leading-none">◆</span>} label={`${s.gold}`} tone="#ffd27a" title="gold" />}
                    {s.wardCharges > 0 && <Chip icon={<IconRelic className="h-3 w-3" />} label={`WARD ${s.wardCharges}`} tone="#59a5ff" title="ward charges" />}
                    {s.brace && <Chip icon={<IconShield className="h-3 w-3" />} label="BRACED" tone="#b8c4d0" title="next blow blocked" />}
                    {s.smokeTurns > 0 && <Chip icon={<IconEye className="h-3 w-3" />} label={`SMOKE ${s.smokeTurns}`} tone="#8f9aa6" title="hidden" />}
                    {s.relicTaken && <Chip icon={<IconRelic className="h-3 w-3" />} label="RELIC" tone="#ffc94d" title="carrying the relic" />}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* pause */}
          <div className="pointer-events-auto">
            <TopBtn onClick={() => { setPaused(true); sfx.play("ui"); }} title="Pause (Esc)">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><rect x="6" y="5" width="4" height="14" /><rect x="14" y="5" width="4" height="14" /></svg>
            </TopBtn>
          </div>
        </div>

        {/* turn + collapse */}
        <div className="mt-2 flex items-center gap-2">
          <div className="inline-flex items-center gap-2 border-2 border-[#07090c] bg-[#1c2026] px-2 py-1" style={{ boxShadow: "inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10, 0 2px 0 rgba(0,0,0,0.6)" }}>
            <IconHourglass className="h-3.5 w-3.5 text-stonelit" />
            <span className="font-pixel text-[10px] tracking-wider text-bone/85">{s.mode === "endless" && <span style={{ color: "#ffb457" }}>FLOOR {s.floor} · </span>}TURN {s.turn}</span>
            {!firstAttempt.current && <span className="font-pixel text-[9px] tracking-widest text-[#ffb457]">· PRACTICE</span>}
            <span className="font-mono text-[10px] text-stone">·</span>
            <span className="font-mono text-[10px] text-stonelit">{s.phase === "descent" ? "descending" : "escaping"}</span>
          </div>
          {s.relicTaken && (
            <div className="flex min-w-0 flex-1 items-center gap-2 border-2 border-[#07090c] bg-[#1c2026] px-2 py-1.5" style={{ boxShadow: "inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10, 0 2px 0 rgba(0,0,0,0.6)" }}>
              <span className="hidden shrink-0 font-pixel text-[9px] tracking-widest sm:inline" style={{ color: gapColor }}>
                COLLAPSE
              </span>
              <span className="shrink-0 font-pixel text-[9px] tracking-widest sm:hidden" style={{ color: gapColor }}>
                ⚠
              </span>
              <div className="relative h-1.5 min-w-0 flex-1 border border-stone/40 bg-void">
                <div
                  className="absolute inset-y-0 left-0 transition-[width] duration-300"
                  style={{ width: `${gapPct * 100}%`, background: `linear-gradient(90deg, ${gapColor}, ${gapColor}55)` }}
                />
                <div
                  className={`absolute inset-y-[-3px] w-0.5 ${gap <= 3 ? "dd-blink" : ""}`}
                  style={{ left: `${gapPct * 100}%`, background: "#ff6a3d", boxShadow: "0 0 8px #ff6a3d" }}
                />
              </div>
              <span className="shrink-0 font-mono text-[10px]" style={{ color: gapColor }}>
                {gap} tile{gap === 1 ? "" : "s"}
              </span>
            </div>
          )}
        </div>
        {/* this floor's twist */}
        {s.mod && s.mode === "endless" && (
          <div className="mt-1.5">
            <button
              onClick={() => setModCard(true)}
              className="pointer-events-auto inline-flex items-center gap-1.5 border-2 border-[#07090c] bg-[#1c2026] px-2 py-1"
              style={{ boxShadow: `inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10, 0 2px 0 rgba(0,0,0,0.6), inset 0 0 0 1px ${MODS[s.mod].accent}55` }}
              aria-label={`This floor's twist: ${MODS[s.mod].name}`}
            >
              <span className="font-pixel text-[9px] tracking-widest" style={{ color: MODS[s.mod].accent }}>
                {MODS[s.mod].name.toUpperCase()}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* ---------------- this floor's twist ---------------- */}
      {modCard && s.mod && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 px-5 backdrop-blur-[2px]" onClick={() => setModCard(false)}>
          <PixPanel scale={3} className="dd-pop w-full max-w-xs px-3 py-4 text-center" onClick={(e) => e.stopPropagation()}>
            <PixTitle color="#8f9aa6">
              <span className="text-[9px] tracking-[0.35em]">FLOOR {s.floor} HAS A TWIST</span>
            </PixTitle>
            <p className="mt-3 font-display text-[26px] leading-none" style={{ color: MODS[s.mod].accent, textShadow: "3px 3px 0 #07090c" }}>
              {MODS[s.mod].name.toUpperCase()}
            </p>
            <div className="mx-auto mt-3 h-[3px] w-16" style={{ background: MODS[s.mod].accent, opacity: 0.6 }} />
            <p className="mt-3 font-mono text-[12px] leading-relaxed text-[#d8dde2]">{rich(MODS[s.mod].blurb.replace(" this week", " down here"))}</p>
            <p className="mt-2 font-mono text-[10px] text-[#8f9aa6]">Just this floor. The next one is back to normal.</p>
            <button onClick={() => setModCard(false)} className="dd-pixbtn mt-4 w-full py-3 font-pixel text-[10px] tracking-widest" style={{ color: MODS[s.mod].accent }}>
              I'LL MANAGE
            </button>
          </PixPanel>
        </div>
      )}

      {/* ---------------- first-run guidance ---------------- */}
      {!trailer && s.turn < 2 && !s.openChest && !(s.mode === "endless" && s.floor > 1) && (
        <div className="pointer-events-none absolute inset-x-0 top-[36%] z-30 flex justify-center px-4">
          <PixPanel scale={2} className="dd-pop max-w-sm px-3 py-2 text-center">
            <p className="font-display text-[16px] tracking-wide text-bone">{s.mode === "endless" && s.theme ? `Floor ${s.floor}: ${THEMES[s.theme].name}` : "The ladder is behind you."}</p>
            {s.mode === "endless" && s.mod && (
              <p className="mt-1 font-pixel text-[9px] tracking-widest" style={{ color: MODS[s.mod].accent }}>
                {MODS[s.mod].name.toUpperCase()} · {MODS[s.mod].blurb.replace(/[~^_*+=]/g, "").replace(" this week", " down here")}
              </p>
            )}
            {controls === "swipe" ? (
              <p className="mt-1 font-mono text-[11px] leading-relaxed text-stonelit">
                <span className="text-bone/85">Swipe up</span> to walk · <span className="text-bone/85">left / right</span> to turn
                (free) · <span className="text-bone/85">down</span> to step back. Strike and {def.ability.toLowerCase()} are the
                buttons.
              </p>
            ) : (
              <p className="mt-1 font-mono text-[11px] leading-relaxed text-stonelit">
                <span className="text-bone/85">WASD</span> or the pad to move · <span className="text-bone/85">Q / E</span> to turn —
                turning is free · <span className="text-bone/85">SPACE</span> to strike · <span className="text-bone/85">F</span> for{" "}
                {def.ability.toLowerCase()} · <span className="text-bone/85">M</span> for the map.
              </p>
            )}
            <p className="mt-1.5 font-pixel text-[9px] tracking-widest" style={{ color: accent }}>
              FIND THE RELIC. THEN RUN.
            </p>
          </PixPanel>
        </div>
      )}

      {/* Old Maw, across the middle of the screen */}
      {s.maw.caption && (
        <div key={s.maw.caption.id} className="pointer-events-none absolute inset-x-0 top-[30%] z-20 flex justify-center px-6">
          <p className="text-center font-lore text-3xl italic tracking-wide text-[#e8a593] sm:text-4xl" style={{ textShadow: "0 2px 18px rgba(0,0,0,0.95), 0 0 30px rgba(201,96,78,0.45)" }}>
            <MawText text={s.maw.caption.text} mode="caption" />
          </p>
        </div>
      )}

      <HeldWeapon cls={s.cls} skin={skin} holderRef={heldRef} />

      {/* ---------------- bottom ---------------- */}
      <div ref={bottomRef} className="pointer-events-none absolute inset-x-0 bottom-0 z-20 space-y-1.5 p-2 sm:p-3" style={trailer ? { opacity: 0 } : undefined}>
        {/* log */}
        <div className="max-w-xl space-y-0.5">
          {logTail.map((l, i) => (
            <p
              key={l.id}
              className="truncate font-mono text-[10.5px] leading-snug sm:text-[11.5px]"
              style={{
                opacity: 0.45 + (i / Math.max(1, logTail.length - 1)) * 0.55,
                color: l.tone === "maw" ? "#e8a593" : l.tone === "bad" ? "#ff8b7d" : l.tone === "good" ? "#a7e08c" : l.tone === "gold" ? "#ffd98a" : l.tone === "arcane" ? "#c8a6ff" : "#98a3ae",
                textShadow: "0 1px 3px rgba(0,0,0,0.9)",
              }}
            >
              {l.tone === "maw" ? (
                <>
                  <span className="mr-1.5 font-pixel text-[8px] not-italic tracking-widest text-[#c9604e]">OLD MAW</span>
                  <span className="italic">{l.text}</span>
                </>
              ) : (
                l.text
              )}
            </p>
          ))}
        </div>

        <div className="flex items-end justify-between gap-2 sm:gap-4">
          {/* map + pack */}
          <div className="pointer-events-auto flex min-w-0 flex-col items-start gap-1.5">
            <button
              onClick={() => {
                setShowMap((v) => !v);
                sfx.play("ui");
              }}
              title="Explored map (M) — free"
              className="relative active:translate-y-px"
            >
              <PixSlot size={52} ring={showMap ? accent : "#c9922e"}>
                <IconMap className="h-6 w-6" style={{ color: showMap ? accent : "#efe3c8", filter: "drop-shadow(1px 1px 0 #120a07)" }} />
              </PixSlot>
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 font-pixel text-[7px] tracking-widest text-[#efe3c8]" style={{ textShadow: "1px 1px 0 #120a07" }}>
                MAP
              </span>
            </button>
            <PixPanel scale={2} className="px-0.5 py-0.5">
              <div className="grid grid-cols-3 gap-0.5">
                {s.items.map((it, i) => {
                  const d = it ? ITEMS[it.id] : null;
                  return (
                    <button
                      key={i}
                      onClick={() => doItem(i)}
                      disabled={!it}
                      title={d ? `${d.name} — ${d.desc}` : "empty slot"}
                      className="relative active:translate-y-px disabled:cursor-default"
                    >
                      <PixSlot size={40} ring={d ? d.accent : undefined} dim={!d}>
                        {it && <PixIcon rows={ITEM_ICONS[it.id]} size={24} />}
                      </PixSlot>
                      <span className="absolute left-1 top-0.5 font-pixel text-[7px] text-[#8f9aa6]" style={{ textShadow: "1px 1px 0 #07090c" }}>
                        {i + 1}
                      </span>
                      <span className="block h-[9px] text-center font-pixel text-[7px] leading-[9px] tracking-tight" style={{ color: d ? "#efe3c8" : "transparent", textShadow: "1px 1px 0 #120a07" }}>
                        {d ? d.tag : "·"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </PixPanel>
          </div>

          {/* control region */}
          <div className="pointer-events-auto shrink-0">
            <div className="mb-1 flex items-end justify-end gap-1.5">
              <div className="flex flex-col gap-1.5">
                <MedalBtn onClick={doWait} label="WAIT" hint="R" ring="#8f9aa6" size={40}>
                  <PixIcon rows={WAIT_ICON} size={20} />
                </MedalBtn>
              </div>
              <MedalBtn onClick={doAbility} label={def.ability.toUpperCase()} hint="F" ring={accent} size={64} disabled={s.abilityCd > 0 || s.charges === 0} cooldown={s.abilityCd} uses={s.charges}>
                <PixIcon rows={ABILITY_ICONS[s.cls]} size={36} />
              </MedalBtn>
              <MedalBtn onClick={doAttack} label="STRIKE" hint="SPC" ring="#e0a93a" size={64}>
                <PixIcon rows={WEAPON_ICONS[s.cls]} size={36} />
              </MedalBtn>
            </div>
            {controls === "pad" && (
            <div className="grid grid-cols-3 gap-1">
              <PadBtn onClick={() => doTurn(-1)} title="Turn left (Q)">
                <IconTurn className="h-4 w-4" />
              </PadBtn>
              <PadBtn onClick={() => doMove("forward")} title="Forward (W)">
                <IconArrow className="h-4 w-4" />
              </PadBtn>
              <PadBtn onClick={() => doTurn(1)} title="Turn right (E)">
                <IconTurn className="h-4 w-4" flip />
              </PadBtn>
              <PadBtn onClick={() => doMove("left")} title="Step left (A)">
                <IconArrow className="h-4 w-4" dir={-90} />
              </PadBtn>
              <PadBtn onClick={doAttack} title="Strike (Space)" accent={accent}>
                <IconSword className="h-4 w-4" />
              </PadBtn>
              <PadBtn onClick={() => doMove("right")} title="Step right (D)">
                <IconArrow className="h-4 w-4" dir={90} />
              </PadBtn>
              <span />
              <PadBtn onClick={() => doMove("back")} title="Back (S)">
                <IconArrow className="h-4 w-4" dir={180} />
              </PadBtn>
              <span />
            </div>
            )}
          </div>
        </div>
      </div>

      {showMap && <Minimap s={s} version={s.turn * 100 + s.player.x * 7 + s.player.z} onClose={() => setShowMap(false)} />}
      {s.openChest && <ChestModal s={s} onChange={force} />}
      {s.openShrine && <ShrineModal s={s} onChange={force} />}

      {paused && !confirmQuit && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/78 p-4 backdrop-blur-[2px]" onClick={() => setPaused(false)}>
          <PixPanel scale={3} className="dd-pop w-full max-w-xs px-2 py-1" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-center font-display text-[32px] text-bone">Paused</h3>
            <p className="mt-1 text-center font-mono text-[11px] text-stonelit">Nothing moves until you do.</p>
            <div className="mt-5 flex flex-col gap-2">
              <button onClick={() => setPaused(false)} className="dd-pixbtn px-4 py-3 font-pixel text-[10px] tracking-widest text-bone" style={{ borderColor: `${accent}88` }}>
                RESUME
              </button>
              <button onClick={onToggleSound} className="dd-pixbtn flex items-center justify-center gap-2 px-4 py-3 font-pixel text-[10px] tracking-widest text-bone">
                {soundOn ? <IconSound className="h-4 w-4 text-lantern" /> : <IconMute className="h-4 w-4 text-stonelit" />}
                {soundOn ? "SOUND ON" : "SOUND OFF"}
              </button>
              <button
                onClick={() => setControlMode(controls === "swipe" ? "pad" : "swipe")}
                className="dd-pixbtn px-4 py-3 font-pixel text-[10px] tracking-widest text-bone"
              >
                CONTROLS: {controls === "swipe" ? "SWIPE" : "PAD"}
              </button>
              <button
                onClick={() => {
                  const m: TurnMode = turnMode === "inverted" ? "standard" : "inverted";
                  setTurnMode(m);
                  setTurnModeState(m);
                }}
                className="dd-pixbtn px-4 py-3 font-pixel text-[10px] tracking-widest text-bone"
              >
                SWIPE TURNING: <span style={{ color: "#ffb457" }}>{turnMode === "inverted" ? "INVERTED" : "STANDARD"}</span>
              </button>
              {s.mode === "endless" && onSaveQuit && (
                <button
                  onClick={() => {
                    setPaused(false);
                    onSaveQuit(s);
                  }}
                  className="dd-pixbtn px-4 py-3 font-pixel text-[10px] tracking-widest text-[#ffd27a]"
                  style={{ borderColor: "rgba(255,210,122,0.45)" }}
                >
                  SAVE &amp; QUIT
                </button>
              )}
              <button
                onClick={() => { setPaused(false); setConfirmQuit(true); }}
                className="dd-pixbtn flex items-center justify-center gap-2 px-4 py-3 font-pixel text-[10px] tracking-widest text-blood"
                style={{ borderColor: "rgba(232,56,47,0.5)" }}
              >
                <IconExit className="h-4 w-4" /> ABANDON RUN
              </button>
            </div>
          </PixPanel>
        </div>
      )}

      {confirmQuit && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/78 p-4 backdrop-blur-[2px]">
          <PixPanel scale={3} className="dd-pop w-full max-w-sm px-2 py-1">
            <h3 className="font-display text-[24px] text-bone">Climb out empty-handed?</h3>
            <p className="mt-2 font-mono text-[11.5px] leading-relaxed text-stonelit">
              The run ends here. Today&apos;s maze will still be waiting — the same corridors, the same relic — but nothing you
              did on this attempt is kept.
            </p>
            <div className="mt-5 flex gap-2">
              <button onClick={() => setConfirmQuit(false)} className="dd-pixbtn flex-1 px-4 py-2.5 font-pixel text-[10px] tracking-widest text-bone">
                KEEP GOING
              </button>
              <button
                onClick={onTitle}
                className="dd-pixbtn px-4 py-2.5 font-pixel text-[10px] tracking-widest text-blood"
                style={{ borderColor: "rgba(232,56,47,0.5)" }}
              >
                ABANDON
              </button>
            </div>
          </PixPanel>
        </div>
      )}

      {s.status !== "playing" && s.mode !== "endless" && (
        <EndScreen
          s={s}
          prof={prof}
          bones={bonesGot}
          practice={!firstAttempt.current}
          onRetry={() => {
            reported.current = false;
            firstAttempt.current = false;
            setProf(null);
            const g = createGame(dateKey, cls, mode, endless) as GameState & { _run?: number };
            g._run = runId;
            gameRef.current = g;
            dirAccum.current = g.player.dir;
            const y0 = (g.player.dir * Math.PI) / 2;
            viewRef.current = { x: g.player.x + 0.5, z: g.player.z + 0.5, tx: g.player.x + 0.5, tz: g.player.z + 0.5, yaw: y0, tyaw: y0, bob: 0 };
            sfx.setIntensity(0);
            force();
          }}
          onTitle={onTitle}
          onTrophies={onTrophies}
        />
      )}
    </div>
  );
}

function Chip({ icon, label, tone, title }: { icon: React.ReactNode; label: string; tone: string; title: string }) {
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 border-2 border-[#07090c] bg-[#1c2026] px-1 py-px font-pixel text-[8px] tracking-wider"
      style={{ color: tone, boxShadow: "inset 0 1px 0 #3a424b, 0 1px 0 rgba(0,0,0,0.6)" }}
    >
      {icon}
      {label}
    </span>
  );
}

function TopBtn({ children, onClick, title }: { children: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <button onClick={onClick} title={title} className="dd-btn dd-notch flex h-9 w-9 items-center justify-center text-bone/80">
      {children}
    </button>
  );
}

function PadBtn({
  children,
  onClick,
  title,
  accent,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  accent?: string;
}) {
  return (
    <button onClick={onClick} title={title} className="flex items-center justify-center transition-transform active:translate-y-px">
      <PixSlot size={42} ring={accent ?? "#4a545c"}>
        <span style={{ color: accent ?? "#efe3c8", filter: "drop-shadow(1px 1px 0 #120a07)" }}>{children}</span>
      </PixSlot>
    </button>
  );
}

function MedalBtn({
  children,
  onClick,
  label,
  hint,
  ring,
  size,
  disabled,
  cooldown = 0,
  uses = -1,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  hint: string;
  ring: string;
  size: number;
  disabled?: boolean;
  cooldown?: number;
  uses?: number;
}) {
  return (
    <button onClick={onClick} disabled={disabled} title={`${label} (${hint})`} className="group relative flex flex-col items-center transition-transform active:translate-y-px">
      <PixSlot size={size} ring={ring} dim={disabled && cooldown === 0}>
        <span className="transition-transform group-hover:scale-110" style={{ filter: disabled ? "grayscale(0.7) brightness(0.6)" : "drop-shadow(0 0 6px rgba(255,210,122,0.25))" }}>
          {children}
        </span>
        {uses >= 0 && (
          <span
            className="absolute -right-1 -top-1 border-2 border-[#07090c] px-1 font-pixel text-[9px] leading-[14px]"
            style={{ background: uses > 0 ? ring : "#2a3038", color: uses > 0 ? "#07090c" : "#6b7683" }}
          >
            ×{uses}
          </span>
        )}
        {cooldown > 0 && (
          <span className="absolute inset-0 flex items-center justify-center font-pixel text-[18px] text-[#efe3c8]" style={{ textShadow: "2px 2px 0 #120a07" }}>
            {cooldown}
          </span>
        )}
      </PixSlot>
      <span className="-mt-1 border-2 border-[#07090c] bg-[#1c2026] px-1 py-px font-pixel text-[8px] leading-none tracking-wider text-[#e8dcc4]" style={{ boxShadow: "inset 0 1px 0 #4a545c" }}>
        {label}
      </span>
    </button>
  );
}
