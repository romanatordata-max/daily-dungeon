import { useCallback, useEffect, useMemo, useState } from "react";
import { sfx } from "./audio/sfx";
import { GameView } from "./components/GameView";
import { Hero } from "./components/Hero";
import { Title } from "./components/Title";
import { TrophyCase } from "./components/TrophyCase";
import { applyRunUpgrade, themeForFloor, carryOf, rerollPrice, upgradeChoices, classFor, type RunUpgrade, type GameMode, type GameState, type ThemeId } from "./game/engine";
import { BoneAltar, ClassPick, FloorCleared, RunOver, RunTitle, modForFloor, saveBest, type RunState } from "./components/RunScreens";
import type { ModId } from "./game/weekly";
import { clearRun, loadRun, restoreGame, saveRun, serializeGame } from "./game/save";
import { getConsent, setConsent, startSession, track } from "./analytics";
import { checkForUpdate } from "./version";
import { ConsentCard } from "./components/RunScreens";
import { todayKey } from "./game/rng";
import { hasTrophy, loadTrophies, saveTrophy, type Trophy } from "./game/trophies";
import { dayResult } from "./game/history";
import { TUNING } from "./game/tuning";
import { awardRun, profForEndless, type ProfAward } from "./game/proficiency";
import { bonesForEndless, earnBones, runPerks } from "./game/bones";

type Screen = "title" | "hero" | "play" | "trophies" | "pick" | "between" | "over" | "altar";

/** Preview build: endless runs instead of the daily. */
const ENDLESS = true;

function randomDateKey(): string {
  const day = Date.UTC(2027, 0, 1) / 86400000 + Math.floor(Math.random() * 3600);
  return new Date(day * 86400000).toISOString().slice(0, 10);
}

/** The next floor's place: drawn from its depth band (the bag is kept only for old saves). */
function drawTheme(bag: ThemeId[], avoid?: ThemeId, floor = 1): { theme: ThemeId; bag: ThemeId[] } {
  void bag;
  return { theme: themeForFloor(floor, avoid ?? null, Math.random()), bag: [] };
}

/** Menu → labyrinth: a slow fade to black, then a slow fade up into the game. */
const FADE_OUT_MS = 1400;
const HOLD_MS = 350;
const FADE_IN_MS = 1700;

function initialDate(): string {
  try {
    const q = new URLSearchParams(window.location.search);
    const p = q.get("d");
    // other days are for testing only: they need ?debug as well
    if (q.has("debug") && p && /^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
  } catch {
    /* ignore */
  }
  return todayKey();
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("title");
  const [altarBack, setAltarBack] = useState<"title" | "pick">("title");
  const [dateKey, setDateKey] = useState<string>(initialDate);
  const [runId, setRunId] = useState(0);
  const [mode, setMode] = useState<GameMode>(ENDLESS ? "endless" : "daily");
  const [run, setRun] = useState<RunState | null>(null);
  const [nextTheme, setNextTheme] = useState<ThemeId>("ossuary");
  const [over, setOver] = useState<{ cause: string; record: boolean; prof: ProfAward; bones: number } | null>(null);
  const [choices, setChoices] = useState<RunUpgrade[]>([]);
  const [interlude, setInterlude] = useState<{ text: string; show: boolean } | null>(null);
  const [restore, setRestore] = useState<GameState | undefined>(undefined);
  const [saved, setSaved] = useState(() => loadRun<RunState>());
  const [trophies, setTrophies] = useState<Trophy[]>([]);
  const [soundOn, setSoundOn] = useState(true);
  const [dark, setDark] = useState(false);
  const [fadeMs, setFadeMs] = useState(FADE_OUT_MS);

  const [askConsent, setAskConsent] = useState(() => getConsent() === null);
  useEffect(() => {
    startSession();
  }, []);

  useEffect(() => {
    setTrophies(loadTrophies());
  }, []);

  useEffect(() => {
    sfx.setEnabled(soundOn);
  }, [soundOn]);

  // the score plays on the menus; the dungeon (GameView) switches to its hum
  useEffect(() => {
    if (screen !== "play") sfx.setScene("menu");
  }, [screen]);

  useEffect(() => {
    // iOS only unlocks audio inside certain gestures (touchend/click), so keep trying on each
    // until the context is actually running
    const kick = () => sfx.init();
    const evs = ["pointerdown", "touchend", "click", "keydown"] as const;
    for (const e of evs) window.addEventListener(e, kick);
    return () => {
      for (const e of evs) window.removeEventListener(e, kick);
    };
  }, []);

  const [pickCls, setPickCls] = useState<GameState["cls"] | null>(null);
  const cls = useMemo(() => (run ? run.cls : mode === "endless" && pickCls ? pickCls : classFor(dateKey, mode === "endless" ? "daily" : mode)), [dateKey, mode, run, pickCls]);

  /** Fade to black, swap the screen, fade back up. */
  const fadeTo = useCallback((fn: () => void) => {
    setFadeMs(FADE_OUT_MS * 0.6);
    setDark(true);
    window.setTimeout(() => {
      fn();
      window.setTimeout(() => {
        setFadeMs(FADE_IN_MS * 0.7);
        setDark(false);
      }, HOLD_MS);
    }, FADE_OUT_MS * 0.6);
  }, []);

  const beginRun = useCallback(
    (c: GameState["cls"]) => {
      sfx.init();
      sfx.play("ui");
      const { theme, bag } = drawTheme([], undefined, 1);
      setMode("endless");
      if (dark) return;
      setFadeMs(FADE_OUT_MS);
      setDark(true);
      window.setTimeout(() => {
        clearRun();
        setSaved(null);
        setRestore(undefined);
        track("run_start", { mode: "endless", hero: c });
        const mods = (["generous", "lightless", "restless", "hungry", "glass", "brittle"] as ModId[]).sort(() => Math.random() - 0.5);
        setRun({ seed: Math.random().toString(36).slice(2, 10), cls: c, floor: 1, theme, bag, dateKey: randomDateKey(), carry: null, relics: [], kills: 0, turns: 0, mods });
        setRunId((n) => n + 1);
        setScreen("play");
        window.setTimeout(() => {
          setFadeMs(FADE_IN_MS);
          setDark(false);
        }, HOLD_MS);
      }, FADE_OUT_MS);
    },
    [dark]
  );

  const floorDone = useCallback(
    (s: GameState) => {
      if (!run) return;
      const r: RunState = { ...run, kills: run.kills + s.stats.kills, turns: run.turns + s.turn };
      if (s.status === "won") {
        r.carry = carryOf(s);
        track("floor_cleared", { mode: "endless", hero: run.cls, floor: run.floor, theme: run.theme, modifier: s.mod, snatched: !!s.stats.snatched, turns: s.turn, hp: s.player.hp, max_hp: s.player.maxHp, level: s.player.level, gold: s.gold, kills: s.stats.kills });

        r.relics = [...run.relics, run.dateKey];
        r.lastSnatch = s.stats.snatched ? { xp: s.stats.nerveXp ?? 0, gold: TUNING.snatchGold + 2 * s.floorTier } : null;
        const nx = drawTheme(run.bag, run.theme, run.floor + 1);
        setNextTheme(nx.theme);
        r.bag = nx.bag;
        const ch = upgradeChoices(r.carry, Math.random, run.floor + 1, runPerks().discount);
        setChoices(ch);
        saveRun({ run: r, where: "between", between: { choices: ch, nextTheme: nx.theme } });
        setRun(r);
        // Old Maw's parting line stays on screen while the dungeon fades out, lingers on black, then goes
        const line = (s as GameState & { _parting?: string | null })._parting ?? s.maw.caption?.text ?? null;
        setInterlude(line ? { text: line, show: true } : null);
        setFadeMs(1300);
        setDark(true);
        window.setTimeout(() => setInterlude((v) => (v ? { ...v, show: false } : v)), 1300 + 1700);
        window.setTimeout(() => {
          setScreen("between");
          setInterlude(null);
          window.setTimeout(() => {
            setFadeMs(1200);
            setDark(false);
          }, 250);
        }, 1300 + 1700 + 700);
      } else {
        clearRun();
        setSaved(null);
        const record = saveBest(run.floor, run.cls);
        track("run_end", { mode: "endless", hero: run.cls, floor: run.floor, floors_cleared: run.floor - 1, cause: s.cause || "unknown", theme: run.theme, modifier: s.mod, kills: r.kills, turns: r.turns, level: s.player.level, gold: s.gold, new_record: record });
        const cleared = run.floor - 1;
        const prof = awardRun(`E:${run.seed}`, run.cls, s.player.xp, false, profForEndless(cleared, s.player.xp));
        const bones = earnBones(bonesForEndless(cleared), `E:${run.seed}`);
        if (bones) track("bones_earned", { mode: "endless", bones, floors_cleared: cleared });
        setRun(r);
        setOver({ cause: s.cause || "The dark took you.", record, prof, bones });
        fadeTo(() => setScreen("over"));
      }
    },
    [run, fadeTo]
  );

  const reroll = useCallback(
    (times: number) => {
      setRun((r) => {
        if (!r || !r.carry) return r;
        const price = rerollPrice(r.floor + 1, times, runPerks().discount);
        if (r.carry.gold < price) return r;
        const n = { ...r, carry: { ...r.carry, gold: r.carry.gold - price } };
        const ch = upgradeChoices(n.carry!, Math.random, r.floor + 1, runPerks().discount);
        setChoices(ch);
        track("shop_reroll", { floor: r.floor, price, times: times + 1, gold_before: r.carry.gold });
        saveRun({ run: n, where: "between", between: { choices: ch, nextTheme } });
        return n;
      });
      sfx.play("pickup");
    },
    [nextTheme]
  );

  const buy = useCallback(
    (u: RunUpgrade) => {
      setRun((r) => {
        if (!r || !r.carry) return r;
        const n = { ...r, carry: applyRunUpgrade(r.carry, u) };
        track("shop_buy", { floor: r.floor, kind: u.kind, item: u.kind === "item" ? u.item : null, price: u.price, gold_before: r.carry.gold });
        saveRun({ run: n, where: "between", between: { choices: choices.filter((c) => c !== u), nextTheme } });
        return n;
      });
      sfx.play("pickup");
    },
    [choices, nextTheme]
  );

  /** Mid-floor save: the run plus the floor exactly as it stands. */
  const autosave = useCallback(
    (s: GameState) => {
      if (run) saveRun({ run, where: "play", game: serializeGame(s) });
    },
    [run]
  );
  const saveQuit = useCallback(
    (s: GameState) => {
      autosave(s);
      track("save_quit", { floor: s.floor, where: "floor" });
      setSaved(loadRun<RunState>());
      fadeTo(() => setScreen("title"));
    },
    [autosave, fadeTo]
  );
  const quitFromPedlar = useCallback(() => {
    track("save_quit", { where: "shop" });
    setSaved(loadRun<RunState>());
    fadeTo(() => setScreen("title"));
  }, [fadeTo]);

  const continueRun = useCallback(() => {
    const sv = loadRun<RunState>();
    if (!sv) return;
    track("run_continue", { floor: sv.run.floor, where: sv.where, hero: sv.run.cls });
    sfx.init();
    sfx.play("ui");
    setMode("endless");
    fadeTo(() => {
      setRun(sv.run);
      if (sv.where === "between" && sv.between) {
        setChoices(sv.between.choices as RunUpgrade[]);
        setNextTheme(sv.between.nextTheme as ThemeId);
        setRestore(undefined);
        setScreen("between");
      } else {
        try {
          setRestore(sv.game ? restoreGame(sv.game) : undefined);
        } catch {
          // a save from an older build that no longer fits: drop it rather than crash on every Continue
          clearRun();
          setSaved(null);
          setScreen("title");
          return;
        }
        setRunId((n) => n + 1);
        setScreen("play");
      }
    });
  }, [fadeTo]);

  const descend = useCallback(() => {
    if (!run) return;
    sfx.play("ui");
    fadeTo(() => {
      setRestore(undefined);
      setRun({ ...run, floor: run.floor + 1, theme: nextTheme, dateKey: randomDateKey() });
      setRunId((n) => n + 1);
      setScreen("play");
    });
  }, [run, nextTheme, fadeTo]);
  const wonToday = useMemo(() => trophies.some((t) => t.date === dateKey) || hasTrophy(dateKey), [trophies, dateKey]);

  const start = useCallback(() => {
    if (dark) return;
    track("run_start", { mode, hero: cls, date: dateKey });
    sfx.init();
    sfx.play("ui");
    setFadeMs(FADE_OUT_MS);
    setDark(true);
    window.setTimeout(() => {
      setRunId((n) => n + 1);
      setScreen("play");
      window.setTimeout(() => {
        setFadeMs(FADE_IN_MS);
        setDark(false);
      }, HOLD_MS);
    }, FADE_OUT_MS);
  }, [dark]);

  const onVictory = useCallback(
    (s: GameState) => {
      if (hasTrophy(s.dateKey)) return;
      const t: Trophy = {
        date: s.dateKey,
        cls: s.cls,
        turns: s.turn,
        hp: s.player.hp,
        maxHp: s.player.maxHp,
        kills: s.stats.kills,
        chests: s.stats.chests,
        wonAt: Date.now(),
      };
      setTrophies(saveTrophy(t));
    },
    []
  );

  // an old tab picks up the latest build, but only between runs, on a menu
  useEffect(() => {
    const onMenu = screen === "title" || screen === "pick" || screen === "trophies" || screen === "altar";
    if (!onMenu) return;
    let cancelled = false;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      checkForUpdate().then((stale) => {
        if (stale && !cancelled) location.reload();
      });
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", check);
    };
  }, [screen]);

  return (
    <div className="h-full w-full overflow-hidden bg-void text-bone">
      {ENDLESS && screen === "title" && (
        <div className="h-full overflow-y-auto dd-scroll">
          <RunTitle
            saved={saved ? { floor: saved.run.floor, cls: saved.run.cls, where: saved.where } : null}
            onContinue={continueRun}
            dateKey={dateKey}
            onTrophies={() => setScreen("trophies")}
            onAltar={() => {
              sfx.init();
              sfx.play("ui");
              setScreen("altar");
            }}
            trophyCount={trophies.length}
            onDateChange={(k) => setDateKey(k)}
            soundOn={soundOn}
            onToggleSound={() => {
              sfx.init();
              setSoundOn((v) => !v);
            }}
            dailyDone={!!dayResult(dateKey)}
            onBegin={() => {
              sfx.init();
              sfx.play("ui");
              setScreen("pick");
            }}
            onDaily={() => {
              sfx.init();
              sfx.play("ui");
              setRun(null);
              setMode("daily");
              setScreen("hero");
            }}
            onGauntlet={() => {
              sfx.init();
              sfx.play("ui");
              setRun(null);
              setMode("gauntlet");
              setScreen("hero");
            }}
          />
        </div>
      )}
      {screen === "pick" && (
        <div className="h-full overflow-y-auto dd-scroll">
          <ClassPick
            onPick={(c) => {
              sfx.play("ui");
              setRun(null);
              setMode("endless");
              setPickCls(c);
              setScreen("hero");
            }}
            onBack={() => setScreen("title")}
            onLocked={() => {
              sfx.play("ui");
              setAltarBack("pick");
              setScreen("altar");
            }}
          />
        </div>
      )}
      {screen === "altar" && (
        <div className="h-full overflow-y-auto dd-scroll">
          <BoneAltar
            onBack={() => {
              setScreen(altarBack);
              setAltarBack("title");
            }}
            onBuy={(what, price) => {
              sfx.play("pickup");
              track("altar_buy", { what, price });
            }}
          />
        </div>
      )}
      {screen === "between" && run && (
        <div className="h-full overflow-y-auto dd-scroll">
          <FloorCleared run={run} next={nextTheme} choices={choices} onBuy={buy} onReroll={reroll} onDescend={descend} onSaveQuit={quitFromPedlar} />
        </div>
      )}
      {screen === "over" && run && over && (
        <div className="h-full overflow-y-auto dd-scroll">
          <RunOver run={run} cause={over.cause} record={over.record} prof={over.prof} bones={over.bones} onAgain={() => setScreen("pick")} onTitle={() => setScreen("title")} />
        </div>
      )}

      {!ENDLESS && screen === "title" && (
        <div className="h-full overflow-y-auto dd-scroll">
          <Title
            dateKey={dateKey}
            cls={cls}
            onDescend={() => {
              sfx.init();
              sfx.play("ui");
              setMode("daily");
              setScreen("hero");
            }}
            onGauntlet={() => {
              sfx.init();
              sfx.play("ui");
              setMode("gauntlet");
              setScreen("hero");
            }}
            onTrophies={() => setScreen("trophies")}
            onDateChange={(k) => setDateKey(k)}
            trophyCount={trophies.length}
            wonToday={wonToday}
            soundOn={soundOn}
            onToggleSound={() => {
              sfx.init();
              setSoundOn((v) => !v);
            }}
          />
        </div>
      )}

      {screen === "hero" && (
        <div className="h-full overflow-y-auto dd-scroll">
          <Hero
            cls={cls}
            dateKey={dateKey}
            mode={mode}
            onEnter={mode === "endless" ? () => beginRun(cls) : start}
            onBack={() => setScreen(mode === "endless" ? "pick" : "title")}
            leaving={dark}
          />
        </div>
      )}

      {screen === "play" && (
        <GameView
          key={`${mode}-${dateKey}-${runId}`}
          dateKey={mode === "endless" && run ? run.dateKey : dateKey}
          mode={mode}
          endless={mode === "endless" && run ? { seed: run.seed, floor: run.floor, theme: run.theme, carry: run.carry, mod: modForFloor(run, run.floor), perks: runPerks() } : undefined}
          restore={mode === "endless" ? restore : undefined}
          onAutosave={autosave}
          onSaveQuit={saveQuit}
          onFloorDone={floorDone}
          cls={cls}
          runId={runId}
          onTitle={() => {
            // abandoning an endless run throws its save away too
            if (mode === "endless") {
              if (run) track("run_abandon", { floor: run.floor, hero: run.cls });
              clearRun();
              setSaved(null);
            }
            setScreen("title");
          }}
          onTrophies={() => setScreen("trophies")}
          onVictory={onVictory}
          soundOn={soundOn}
          onToggleSound={() => setSoundOn((v) => !v)}
        />
      )}

      {screen === "trophies" && (
        <div className="h-full overflow-y-auto dd-scroll">
          <TrophyCase trophies={trophies} onBack={() => setScreen("title")} />
        </div>
      )}

      {askConsent && screen === "title" && (
        <ConsentCard
          onAnswer={(yes) => {
            setConsent(yes ? "yes" : "no");
            setAskConsent(false);
            if (yes) startSession();
          }}
        />
      )}
      {interlude && (
        <div className="pointer-events-none fixed inset-x-0 top-[30%] z-[101] flex justify-center px-6">
          <p
            className="text-center font-lore text-3xl italic tracking-wide text-[#e8a593] sm:text-4xl"
            style={{ textShadow: "0 2px 18px rgba(0,0,0,0.95), 0 0 30px rgba(201,96,78,0.45)", opacity: interlude.show ? 1 : 0, transition: "opacity 700ms ease" }}
          >
            {interlude.text}
          </p>
        </div>
      )}
      <div
        className="pointer-events-none fixed inset-0 z-[100] bg-black"
        style={{ opacity: dark ? 1 : 0, transition: `opacity ${fadeMs}ms cubic-bezier(0.45, 0, 0.55, 1)` }}
      />
    </div>
  );
}