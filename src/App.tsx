import { useCallback, useEffect, useMemo, useState } from "react";
import { sfx } from "./audio/sfx";
import { GameView } from "./components/GameView";
import { Hero } from "./components/Hero";
import { Title } from "./components/Title";
import { TrophyCase } from "./components/TrophyCase";
import { classFor, type GameMode, type GameState } from "./game/engine";
import { todayKey } from "./game/rng";
import { hasTrophy, loadTrophies, saveTrophy, type Trophy } from "./game/trophies";

type Screen = "title" | "hero" | "play" | "trophies";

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
  const [dateKey, setDateKey] = useState<string>(initialDate);
  const [runId, setRunId] = useState(0);
  const [mode, setMode] = useState<GameMode>("daily");
  const [trophies, setTrophies] = useState<Trophy[]>([]);
  const [soundOn, setSoundOn] = useState(true);
  const [dark, setDark] = useState(false);
  const [fadeMs, setFadeMs] = useState(FADE_OUT_MS);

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

  const cls = useMemo(() => classFor(dateKey, mode), [dateKey, mode]);
  const wonToday = useMemo(() => trophies.some((t) => t.date === dateKey) || hasTrophy(dateKey), [trophies, dateKey]);

  const start = useCallback(() => {
    if (dark) return;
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

  return (
    <div className="h-full w-full overflow-hidden bg-void text-bone">
      {screen === "title" && (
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
          <Hero cls={cls} dateKey={dateKey} mode={mode} onEnter={start} onBack={() => setScreen("title")} leaving={dark} />
        </div>
      )}

      {screen === "play" && (
        <GameView
          key={`${mode}-${dateKey}-${runId}`}
          dateKey={dateKey}
          mode={mode}
          cls={cls}
          runId={runId}
          onTitle={() => setScreen("title")}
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

      <div
        className="pointer-events-none fixed inset-0 z-[100] bg-black"
        style={{ opacity: dark ? 1 : 0, transition: `opacity ${fadeMs}ms cubic-bezier(0.45, 0, 0.55, 1)` }}
      />
    </div>
  );
}