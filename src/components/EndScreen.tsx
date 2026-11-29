import { BonesLine } from "./pix";
import { SnatchNote } from "./RunScreens";
import { SNATCH_BONES } from "../game/bones";
import { CLASSES } from "../game/content";
import { relicOf, type GameState } from "../game/engine";

import { prettyDate } from "../game/rng";
import { EmberField } from "./Atmosphere";
import { HI, PixIcon, PixPanel, PixSlot, PixTitle, WEAPON_ICONS, rich, skinPal } from "./pix";
import { RelicArt, RelicSprite } from "./RelicArt";
import { Compare } from "./Compare";
import { shareText } from "../game/share";
import { dayResult, runKey, streaks } from "../game/history";
import { PROF_LEVELS, PROF_MAX, SKINS, levelProgress, type ProfAward } from "../game/proficiency";
import { useEffect, useState } from "react";

export function EndScreen({
  s,
  prof,
  bones = 0,
  practice,
  onRetry,
  onTitle,
  onTrophies,
}: {
  s: GameState;
  prof: ProfAward | null;
  bones?: number;
  practice: boolean;
  onRetry: () => void;
  onTitle: () => void;
  onTrophies: () => void;
}) {
  const won = s.status === "won";
  const def = CLASSES[s.cls];
  const relic = relicOf(s);
  const tone = won ? HI.gold : "#e8382f";
  const maw = [...s.log].reverse().find((l) => l.tone === "maw");

  const stats: [string, number | string, string][] = [
    ["TURNS", s.turn, HI.bone],
    ["KILLS", s.stats.kills, HI.blood],
    ["CHESTS", s.stats.chests, HI.gold],
    ["DEPTH", s.stats.deepest, HI.frost],
  ];

  return (
    <div className="absolute inset-0 z-50 overflow-y-auto bg-void/95 backdrop-blur-sm dd-scroll dd-grain">
      <EmberField accent={tone} density={won ? 60 : 26} />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: won
            ? "radial-gradient(ellipse 80% 40% at 50% 28%, rgba(255,201,77,0.2), transparent 70%)"
            : "radial-gradient(ellipse 80% 40% at 50% 28%, rgba(232,56,47,0.14), transparent 70%)",
        }}
      />
      <div className="pointer-events-none absolute inset-0 dd-scan opacity-35" />

      <div className="dd-pop relative mx-auto flex min-h-full w-full max-w-sm flex-col px-4 pb-6 pt-8">
        {/* headline */}
        <div className="text-center">
          <PixTitle color="#8f9aa6">
            <span className="text-[8px] tracking-[0.3em]">{s.mode === "gauntlet" ? "THE GAUNTLET · " : ""}{prettyDate(s.dateKey).toUpperCase()}</span>
          </PixTitle>
          {practice && (
            <div className="mx-auto mt-2 inline-block border-2 border-[#07090c] bg-[#2a2116] px-2.5 py-1" style={{ boxShadow: "inset 0 2px 0 #c9922e" }}>
              <PixTitle color={HI.amber}>
                <span className="text-[9px]">PRACTICE RUN · NOTHING EARNED</span>
              </PixTitle>
            </div>
          )}
          <h2 className="mt-2 font-display text-[32px] leading-none" style={{ color: tone, textShadow: "3px 3px 0 #07090c" }}>
            {won ? "DAYLIGHT" : "THE DAY ENDS"}
          </h2>
        </div>

        {/* the relic: held up in gold, or left behind in the dark */}
        <div className="mt-2 flex justify-center">
          {won ? (
            <RelicArt relic={relic} size={112} />
          ) : (
            <div className="relative flex h-[150px] w-[180px] items-center justify-center">
              <RelicSprite relic={relic} size={96} dim />
              <span className="absolute bottom-2 font-pixel text-[8px] tracking-[0.3em] text-[#6b7683]">IT STAYS BELOW</span>
            </div>
          )}
        </div>

        <p className="text-center font-mono text-[12px] leading-relaxed text-[#c8ced4]">
          {won ? (
            <>
              {rich(
                s.stats.snatched
                  ? `You snatched ^${relic.name}^ from under its guardian and climbed the =ladder= with it chasing you.`
                  : `You climbed the =ladder= with ^${relic.name}^ under one arm and grit in your teeth.`,
                HI.bone
              )}
              {s.stats.snatched && (
                <span className="mt-1 flex justify-center">
                  <SnatchNote xp={s.stats.nerveXp ?? 0} bones={practice ? 0 : SNATCH_BONES} />
                </span>
              )}
            </>
          ) : (
            <>
              <span style={{ color: HI.blood }}>{s.cause || "The dungeon kept you."}</span>{" "}
              {rich(`^${relic.name}^ waits for someone else.`)}
            </>
          )}
        </p>

        {maw && (
          <p className="mt-3 text-center font-lore text-[17px] italic leading-snug text-[#e8a593]" style={{ textShadow: "2px 2px 0 #07090c" }}>
            &ldquo;{maw.text}&rdquo;
            <span className="mt-1 block font-pixel text-[8px] not-italic tracking-[0.3em] text-[#c9604e]">OLD MAW</span>
          </p>
        )}

        {/* the run */}
        <PixPanel scale={2} className="mt-4">
          <div className="flex items-center gap-2.5 border-b-2 border-[#0b0d10] pb-2">
            <PixSlot size={40} ring={def.accent}>
              <PixIcon rows={WEAPON_ICONS[s.cls]} size={22} />
            </PixSlot>
            <div className="min-w-0 flex-1 font-mono text-[11px] leading-snug text-[#a9b4be]">
              <p>
                Ran as the <b style={{ color: def.accent }}>{def.name}</b>, reached <b style={{ color: def.accent }}>level {s.player.level}</b>
              </p>
              <p>
                <b style={{ color: HI.blood }}>
                  {s.player.hp}/{s.player.maxHp}
                </b>{" "}
                health left · <b className="text-bone">{s.stats.steps}</b> steps walked
              </p>
            </div>
          </div>
          <div className="grid grid-cols-4 py-2 text-center">
            {stats.map(([k, v, c], i) => (
              <div key={k} className={`flex flex-col items-center justify-center gap-2 text-[7px] leading-none ${i ? "border-l-2 border-[#0b0d10]" : ""}`}>
                <PixTitle color="#8f9aa6">
                  <span className="text-[7px]">{k}</span>
                </PixTitle>
                <p className="font-display text-[16px] leading-none" style={{ color: c, textShadow: "2px 2px 0 #07090c" }}>
                  {v}
                </p>
              </div>
            ))}
          </div>
        </PixPanel>

        {s.mode === "daily" && <StreakLine date={s.dateKey} />}

        <Compare date={s.dateKey} mode={s.mode} won={won} turns={s.turn} tone={tone} />

        {prof && <ProfPanel prof={prof} />}
        {bones > 0 && <BonesLine n={bones} />}

        {won && !practice && (
          <div className="mt-2.5 flex items-center justify-center gap-2 border-2 border-[#07090c] bg-[#2a2116] px-3 py-2" style={{ boxShadow: "inset 0 2px 0 #c9922e, inset 0 -2px 0 #4a2e10" }}>
            <PixTitle color={HI.gold}>
              <span className="text-[9px]">TROPHY ADDED TO THE {def.name.toUpperCase()} SHELF</span>
            </PixTitle>
          </div>
        )}

        <div className="min-h-4 flex-1" />

        {/* what next */}
        <div className="mt-4 flex flex-col gap-2">
          <button onClick={onTitle} className="dd-descend relative overflow-hidden py-3.5" style={{ ["--c" as string]: tone }}>
            <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 dd-sweep" style={{ background: `linear-gradient(90deg, transparent, ${tone}2e, transparent)` }} />
            <span className="relative font-pixel text-[17px] tracking-[0.16em]" style={{ color: tone, textShadow: "2px 2px 0 #07090c" }}>
              BACK TO THE MENU
            </span>
          </button>
          <ShareButton s={s} practice={practice} />
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onRetry} className="dd-pixbtn py-3 font-pixel text-[10px] tracking-widest text-bone">
              PRACTICE AGAIN
            </button>
            <button onClick={onTrophies} className="dd-pixbtn py-3 font-pixel text-[10px] tracking-widest text-bone">
              TROPHY <span style={{ color: HI.gold }}>CABINET</span>
            </button>
          </div>
        </div>
        <p className="mt-3 text-center font-mono text-[10px] text-[#6b7683]">
          {rich("One run a day counts. Your *first run* decides today's ^trophy^, *proficiency* and *streak*. Practice runs earn nothing.", HI.bone)}
        </p>
      </div>
    </div>
  );
}

/** Class proficiency earned by this run, with the bar filling up and any weapon it unlocked. */
export function ProfPanel({ prof }: { prof: ProfAward }) {
  const def = CLASSES[prof.cls];
  const [shown, setShown] = useState(prof.before);
  useEffect(() => {
    const t = window.setTimeout(() => setShown(prof.after), 500);
    return () => window.clearTimeout(t);
  }, [prof.after]);
  const lv = prof.levelAfter;
  const pct = shown === prof.after ? levelProgress(prof.after) : prof.levelAfter > prof.levelBefore ? 0 : levelProgress(prof.before);
  const next = lv < PROF_MAX ? PROF_LEVELS[lv] : null;
  const nextSkin = SKINS[prof.cls].find((k) => k.level > lv);

  return (
    <PixPanel scale={2} className="mt-2.5">
      <div className="flex items-baseline justify-between">
        <PixTitle color={def.accent}>
          <span className="text-[9px]">{def.name.toUpperCase()} PROFICIENCY</span>
        </PixTitle>
        <span className="font-pixel text-[9px]" style={{ color: prof.gained ? HI.gold : "#6b7683" }}>
          {prof.gained ? `+${prof.gained}` : "PRACTICE"}
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <span className="font-display text-[24px] leading-none" style={{ color: def.accent, textShadow: "2px 2px 0 #07090c" }}>
          {lv}
        </span>
        <div className="relative h-[14px] flex-1 border-2 border-[#07090c] bg-[#0b0d10]">
          <div
            className="absolute inset-y-0 left-0 transition-[width] duration-1000 ease-out"
            style={{ width: `${pct * 100}%`, background: `linear-gradient(180deg, ${def.accent}, ${def.accentDim})` }}
          />
          <div className="absolute inset-x-0 top-0 h-[2px] bg-white/20" />
        </div>
        <span className="font-pixel text-[7px] text-[#8f9aa6]">{next === null ? "MAX" : `${prof.after}/${next}`}</span>
      </div>
      {prof.unlocked.length > 0 ? (
        prof.unlocked.map((k) => (
          <div key={k.id} className="mt-2 flex items-center gap-2.5 border-2 border-[#07090c] bg-[#2a2116] p-1.5" style={{ boxShadow: "inset 0 2px 0 #c9922e, inset 0 -2px 0 #4a2e10" }}>
            <PixSlot size={40} ring={k.pal.glow ?? HI.gold}>
              <PixIcon rows={WEAPON_ICONS[prof.cls]} pal={skinPal(prof.cls, k)} size={24} />
            </PixSlot>
            <div>
              <PixTitle color={HI.gold}>
                <span className="text-[8px]">NEW WEAPON UNLOCKED</span>
              </PixTitle>
              <p className="font-display text-[16px] leading-tight text-bone">{k.name}</p>
            </div>
          </div>
        ))
      ) : (
        <p className="mt-1.5 font-mono text-[10.5px] text-[#a9b4be]">
          {!prof.counted
            ? rich("Practice run. Proficiency only counts on your *first attempt* each day.", HI.bone)
            : nextSkin
              ? rich(`Reach *level ${nextSkin.level}* to carry the ^${nextSkin.name}^.`, def.accent)
              : rich(`Every ${def.name.toLowerCase()} weapon is yours.`, def.accent)}
        </p>
      )}
    </PixPanel>
  );
}

/** Streak, best streak and record, in one line. */
function StreakLine({ date }: { date: string }) {
  const st = streaks(date);
  return (
    <div className="mt-3 flex items-center justify-center gap-3 font-pixel text-[9px] tracking-widest">
      <span style={{ color: st.current > 0 ? HI.amber : "#6b7683" }}>🔥 STREAK {st.current}</span>
      <span className="text-[#4a545c]">·</span>
      <span className="text-[#8f9aa6]">BEST {st.best}</span>
      <span className="text-[#4a545c]">·</span>
      <span className="text-[#8f9aa6]">
        {st.wins}/{st.played} ESCAPED
      </span>
    </div>
  );
}

/** Share the day's result: the phone's share sheet, or copy to the clipboard. */
function ShareButton({ s, practice }: { s: GameState; practice: boolean }) {
  const [done, setDone] = useState<null | "shared" | "copied" | "failed">(null);
  const share = async () => {
    // a practice run shares the day's real (first) result, not this one
    const first = practice ? dayResult(runKey(s.dateKey, s.mode)) : null;
    const text = shareText(s, 0, first ?? undefined);
    try {
      if (navigator.share) {
        await navigator.share({ text });
        setDone("shared");
        return;
      }
    } catch {
      /* cancelled or unsupported: fall back to copying */
    }
    try {
      await navigator.clipboard.writeText(text);
      setDone("copied");
    } catch {
      setDone("failed");
    }
  };
  return (
    <button onClick={share} className="dd-pixbtn py-3 font-pixel text-[11px] tracking-widest" style={{ color: HI.gold }}>
      {done === "copied" ? "COPIED ✓" : done === "shared" ? "SHARED ✓" : done === "failed" ? "COULDN'T COPY" : "SHARE RESULT"}
    </button>
  );
}
