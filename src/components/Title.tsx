import { useEffect, useState } from "react";
import { getConsent, setConsent } from "../analytics";
import { CLASSES } from "../game/content";
import { relicFor } from "../game/lore";
import { prettyDate, todayKey } from "../game/rng";
import type { ClassId } from "../game/types";
import { EmberField, RelicGlyph } from "./Atmosphere";
import { Logo } from "./Logo";
import { RelicArt } from "./RelicArt";
import { getTurnMode, setTurnMode, type TurnMode } from "../game/prefs";
import { HI, PixPanel, PixTitle, rich } from "./pix";
import { dayResult, runKey, streaks } from "../game/history";
import { IconLock, IconMute, IconSound, IconTrophy } from "./Icons";
import { MODS_ENABLED, activeMod, countdown, gauntletClosesIn, gauntletOpensIn, isSunday, modDays, modFor, weekdayName } from "../game/weekly";

const DEBUG = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("debug");

/** The home menu: logo, tagline, and four buttons. Everything else lives in a card. */
export function Title({
  dateKey,
  cls,
  onDescend,
  onGauntlet,
  onTrophies,
  onDateChange,
  trophyCount,
  wonToday,
  soundOn,
  onToggleSound,
}: {
  dateKey: string;
  cls: ClassId;
  onDescend: () => void;
  onGauntlet: () => void;
  onTrophies: () => void;
  onDateChange: (k: string) => void;
  trophyCount: number;
  wonToday: boolean;
  soundOn: boolean;
  onToggleSound: () => void;
}) {
  const [card, setCard] = useState<null | "how" | "settings" | "gauntlet">(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(t);
  }, []);
  const mod = modFor(dateKey);
  const modToday = activeMod(dateKey);
  const strikeDays = modDays(dateKey);
  const gOpen = isSunday(dateKey);
  const gDone = gOpen ? dayResult(runKey(dateKey, "gauntlet")) : null;
  const def = CLASSES[cls];
  const relic = relicFor(dateKey);
  const short = typeof window !== "undefined" && window.innerHeight < 720;

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden bg-void dd-grain" style={{ ["--accent" as string]: def.accent }}>
      <EmberField accent="#ffb457" density={40} />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse 80% 45% at 50% 30%, rgba(255,160,70,0.13), transparent 70%), radial-gradient(ellipse 120% 50% at 50% 110%, rgba(0,0,0,0.9), transparent 60%)" }}
      />
      <div className="pointer-events-none absolute inset-0 dd-scan opacity-35" />

      <div className={`relative mx-auto flex w-full max-w-sm flex-1 flex-col px-6 ${short ? "pb-3 pt-5" : "pb-8 pt-14"}`}>
        {/* logo */}
        <div className="dd-rise text-center">
          <Logo className={`mx-auto max-w-full ${short ? "w-[200px]" : "w-[250px]"}`} />
          <p className={`font-mono text-[12.5px] leading-relaxed text-[#a9b4be] ${short ? "mt-2" : "mt-5"}`}>
            {rich("One _lantern_. One ^relic^.")}
            <br />
            {rich("One way down, and you only get *today*.", HI.bone)}
          </p>
        </div>

        {/* today */}
        <div className={`dd-rise text-center ${short ? "mt-3" : "mt-6"}`} style={{ animationDelay: "90ms" }}>
          <PixTitle color="#8f9aa6">
            <span className="text-[8px] tracking-[0.3em]">{prettyDate(dateKey).toUpperCase()}</span>
          </PixTitle>
          <p className="mt-1 font-display text-[16px] leading-tight" style={{ color: HI.gold, textShadow: "2px 2px 0 #07090c" }}>
            {relic.name}
          </p>
          <p className="mt-0.5 font-mono text-[10.5px] italic text-[#a9b4be]">{relic.line}</p>
          {(() => {
            const done = dayResult(dateKey);
            return done ? (
              <p className="mt-1.5 font-mono text-[10.5px] text-[#a9b4be]">
                {rich(done.won ? "Today's run: *escaped*. Descend again to *practise*; nothing more is earned today." : "Today's run: ~fell~. Descend again to *practise*; nothing more is earned today.", HI.amber)}
              </p>
            ) : null;
          })()}
          {(() => {
            const st = streaks(dateKey);
            return st.current > 0 ? (
              <p className="mt-1.5 font-pixel text-[9px] tracking-widest" style={{ color: HI.amber }}>
                🔥 {st.current} DAY STREAK
              </p>
            ) : null;
          })()}
          {wonToday && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[#a9b4be]">
              <RelicGlyph size={14} accent="#ffc94d" /> {rich("Already ^brought up^. Descend again for practice.")}
            </p>
          )}
        </div>

        {/* this week's modifier: strikes on one or two days (parked: MODS_ENABLED) */}
        {MODS_ENABLED && <div className={`dd-rise mx-auto max-w-[19rem] text-center ${short ? "mt-2" : "mt-3"}`} style={{ animationDelay: "110ms" }}>
          <span className="inline-block border-2 border-[#07090c] bg-[#14171b] px-2 py-0.5" style={{ boxShadow: `inset 0 0 0 1px ${mod.accent}${modToday ? "cc" : "44"}` }}>
            <PixTitle color={modToday ? mod.accent : "#8f9aa6"}>
              <span className="text-[8px] tracking-[0.25em]">
                {modToday ? `TODAY · ${mod.name.toUpperCase()}` : `THIS WEEK · ${mod.name.toUpperCase()} · ${strikeDays.map(weekdayName).join(" & ").toUpperCase()}`}
              </span>
            </PixTitle>
          </span>
          {modToday && <p className="mt-1 font-mono text-[10px] leading-snug text-[#8f9aa6]">{rich(mod.blurb)}</p>}
        </div>}

        {/* today's relic, filling the gap above the menu */}
        <div className={`dd-rise flex flex-1 items-center justify-center py-1 ${short ? "min-h-[4.5rem]" : "min-h-[6.5rem]"}`} style={{ animationDelay: "140ms" }}>
          <RelicArt relic={relic} size={short ? 72 : 104} />
        </div>

        {/* menu */}
        <nav className="dd-rise flex flex-col gap-2" style={{ animationDelay: "180ms" }}>
          <button onClick={onDescend} className="dd-descend group relative flex items-center justify-center gap-3 overflow-hidden py-3.5">
            <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 dd-sweep" style={{ background: "linear-gradient(90deg, transparent, rgba(255,180,87,0.18), transparent)" }} />
            <span className="relative font-pixel text-[22px] tracking-[0.2em] text-[#ffb457]" style={{ textShadow: "2px 2px 0 #07090c" }}>
              DESCEND
            </span>
          </button>
          <button
            onClick={gOpen ? onGauntlet : () => setCard("gauntlet")}
            className="dd-gauntlet group relative flex items-center justify-center gap-2 overflow-hidden px-3 py-2.5"
            title={gOpen ? "The Gauntlet is open today" : "The Gauntlet opens on Sunday"}
          >
            {gOpen ? <span className="font-pixel text-[12px] text-[#ff5a4a]">⚔</span> : <IconLock className="h-3.5 w-3.5 text-[#ff5a4a]" />}
            <span className="font-pixel text-[12px] tracking-[0.18em] text-[#ff6a5a]" style={{ textShadow: "2px 2px 0 #07090c" }}>
              THE GAUNTLET
            </span>
            <span
              className={`ml-1 border-2 border-[#07090c] px-1.5 py-0.5 font-pixel text-[9px] tracking-wider ${gOpen && !gDone ? "dd-blink-soft" : ""}`}
              style={{ background: "#2a0806", color: "#ff3b2f", boxShadow: "inset 0 0 0 1px #7a1a14", textShadow: "1px 1px 0 #07090c" }}
            >
              {gOpen ? (gDone ? (gDone.won ? "SURVIVED" : "FELL") + " · PRACTICE" : `CLOSES ${countdown(gauntletClosesIn(now)).toUpperCase()}`) : countdown(gauntletOpensIn(now, dateKey)).toUpperCase()}
            </span>
          </button>
          <MenuBtn onClick={onTrophies}>
            <IconTrophy className="h-4 w-4 text-gold" /> TROPHY <span style={{ color: HI.gold }}>CABINET</span>
            <span className="ml-1 border-2 border-[#07090c] bg-[#0b0d10] px-1.5 py-0.5 text-[9px] text-gold">{trophyCount}</span>
          </MenuBtn>
          <div className="grid grid-cols-2 gap-2.5">
            <MenuBtn onClick={() => setCard("how")}>HOW TO PLAY</MenuBtn>
            <MenuBtn onClick={() => setCard("settings")}>SETTINGS</MenuBtn>
          </div>
        </nav>

        <p className="mt-4 text-center font-mono text-[10px] text-[#6b7683]">{rich("Same maze for *everyone* today. No accounts, no ~rerolls~.", HI.bone)}</p>
        <p className="mt-2 text-center font-mono text-[10px] text-[#6b7683]">
          A game by{" "}
          <a href="https://david-roman-portfolio.vercel.app" target="_blank" rel="noopener" className="text-[#c8ced4] underline decoration-[#4a545c] underline-offset-2 hover:text-[#ffb457]">
            David Roman
          </a>
        </p>
      </div>

      {card && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/80 p-3 backdrop-blur-[2px] sm:items-center" onClick={() => setCard(null)}>
          <PixPanel scale={3} className="dd-pop max-h-[86vh] w-full max-w-sm overflow-y-auto px-2 py-1 dd-scroll" onClick={(e) => e.stopPropagation()}>
            {card === "how" ? (
              <HowToPlay />
            ) : card === "gauntlet" ? (
              <GauntletCard opensIn={countdown(gauntletOpensIn(now, dateKey)).toUpperCase()} />
            ) : (
              <Settings dateKey={dateKey} onDateChange={onDateChange} soundOn={soundOn} onToggleSound={onToggleSound} />
            )}
            <button onClick={() => setCard(null)} className="dd-pixbtn mt-5 w-full py-3 font-pixel text-[10px] tracking-widest text-bone">
              {card === "how" ? "GOT IT" : card === "gauntlet" ? "I'LL BE BACK" : "DONE"}
            </button>
          </PixPanel>
        </div>
      )}
    </div>
  );
}

/** Settings row: share anonymous play data or not. */
function ShareDataToggle() {
  const [on, setOn] = useState(() => getConsent() === "yes");
  return (
    <button
      onClick={() => {
        setConsent(on ? "no" : "yes");
        setOn(!on);
      }}
      className="dd-pixbtn flex w-full items-center justify-between px-4 py-3 font-pixel text-[10px] tracking-widest text-bone"
    >
      SHARE PLAY DATA
      <span style={{ color: on ? "#a7e08c" : "#8f9aa6" }}>{on ? "ON" : "OFF"}</span>
    </button>
  );
}

/** The locked Gauntlet: Old Maw explains, in its own voice. */
function GauntletCard({ opensIn }: { opensIn: string }) {
  return (
    <div className="px-1 pt-2 text-center">
      <PixTitle color="#ff5a4a">
        <span className="text-[18px]">THE GAUNTLET</span>
      </PixTitle>
      <p className="mt-1 font-pixel text-[8px] tracking-[0.3em] text-[#c9604e]">OLD MAW SPEAKS</p>
      <div className="mt-4 space-y-3 font-lore text-[15px] italic leading-relaxed text-[#e8a593]" style={{ textShadow: "0 0 18px rgba(201,96,78,0.35)" }}>
        <p>Every seventh day I open the deep doors.</p>
        <p>Behind them I keep the things I never show the daylight. The rarest relics. The ones nobody has carried up. Not yet.</p>
        <p>The halls are longer down there. The things in them are hungrier. You get one try, and only for the day.</p>
        <p>Come back on Sunday. I'll be waiting. I am always waiting.</p>
      </div>
      <div className="mt-5 inline-block border-2 border-[#07090c] px-3 py-1.5" style={{ background: "#2a0806", boxShadow: "inset 0 0 0 1px #7a1a14" }}>
        <span className="font-pixel text-[9px] tracking-widest text-[#8f9aa6]">OPENS IN </span>
        <span className="font-pixel text-[13px] tracking-wider text-[#ff3b2f]" style={{ textShadow: "1px 1px 0 #07090c" }}>
          {opensIn}
        </span>
      </div>
    </div>
  );
}

/** First-run choice: which way should a sideways swipe turn you? */
export function TurnChoice({ onPick }: { onPick: (m: TurnMode) => void }) {
  const opt = (m: TurnMode, title: string, line: string, arrow: string, turn: string) => (
    <button onClick={() => onPick(m)} className="dd-pixbtn flex w-full items-center gap-3 px-3 py-3 text-left">
      <span className="flex h-14 w-16 shrink-0 flex-col items-center justify-center border-2 border-[#07090c] bg-[#0b0d10]">
        <span className="font-pixel text-[15px] leading-none text-[#efe3c8]">{arrow}</span>
        <span className="mt-1 font-pixel text-[13px] leading-none" style={{ color: HI.amber }}>
          {turn}
        </span>
      </span>
      <span>
        <PixTitle color={HI.amber}>
          <span className="text-[11px]">{title}</span>
        </PixTitle>
        <span className="mt-1 block font-mono text-[11px] leading-snug text-[#c8ced4]">{rich(line)}</span>
      </span>
    </button>
  );
  return (
    <div>
      <PixTitle color="#ffb457">
        <span className="text-[15px]">TURNING</span>
      </PixTitle>
      <p className="mt-2 font-mono text-[11.5px] leading-relaxed text-[#c8ced4]">
        {rich("When you *swipe sideways*, which way should you turn? Pick what feels natural. You can change it any time in the =pause menu=.", HI.bone)}
      </p>
      <div className="mt-4 space-y-2">
        {opt("standard", "STANDARD", "Swipe _left_ to turn _left_. Like pointing where you want to look.", "◂ swipe", "↺ left")}
        {opt("inverted", "INVERTED", "Swipe _left_ to turn _right_. Like dragging the view with your finger.", "◂ swipe", "↻ right")}
      </div>
    </div>
  );
}

export function MenuBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="dd-pixbtn inline-flex items-center justify-center gap-2 py-3.5 font-pixel text-[10.5px] tracking-widest text-bone">
      {children}
    </button>
  );
}

export function HowToPlay() {
  const [page, setPage] = useState(0);
  const beats: [string, string, string][] = [
    ["Descend", "#ffb457", "Find your way through the dark by _lantern light_. +Turning is free+. Every step is a turn."],
    ["Take the relic", "#ffc94d", "Every floor hides one in its ^deepest room^, and ~something guards it~. Kill it for the experience, or snatch the relic and it follows you out."],
    ["Run", "#e8382f", "The moment you lift it, the floor starts ~falling in~ behind you. _Rubble_ can't be crossed."],
    ["Drop deeper", "#79c25e", "Reach the =rope= with the ^relic^ and you go down to the next floor. Spend your ^gold^ with the pedlar on the way."],
  ];
  const modes: [string, string, string][] = [
    ["Endless", "#ffb457", "Floor after floor until you die. Health, level, gold and your pack come with you. Each depth has a ~twist~ halfway down and on its last floor. Save and quit any time."],
    ["Daily Descent", "#c8ced4", "One maze, the same for everyone today. Get out with the relic. =Only your first run counts.="],
    ["The Gauntlet", "#ff5a4a", "Sundays only. A longer maze, ~meaner~ things, and the ^rarest relics^. One try."],
  ];
  const dots = (
    <span className="flex gap-1.5">
      {[0, 1].map((i) => (
        <span key={i} className="h-[6px] w-[6px]" style={{ background: i === page ? "#ffb457" : "#3a424b" }} />
      ))}
    </span>
  );
  return (
    <div>
      <div className="flex items-center justify-between">
        <PixTitle color="#ffb457">
          <span className="text-[15px]">{page === 0 ? "HOW TO PLAY" : "GOOD TO KNOW"}</span>
        </PixTitle>
        {dots}
      </div>
      {page === 0 ? (
        <ol className="mt-4 space-y-3">
          {beats.map(([t, c, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="font-pixel text-[10px] leading-5" style={{ color: c }}>
                0{i + 1}
              </span>
              <span className="font-mono text-[11.5px] leading-relaxed text-bone/75">
                <b className="font-display text-[16px] tracking-wide" style={{ color: c }}>
                  {t}
                </b>
                <br />
                {rich(d)}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <>
          <div className="mt-4 space-y-2.5">
            {modes.map(([t, c, d]) => (
              <p key={t} className="font-mono text-[11px] leading-relaxed text-stonelit">
                <span className="font-pixel text-[9px] tracking-widest" style={{ color: c }}>
                  {t.toUpperCase()}
                </span>
                <br />
                {rich(d)}
              </p>
            ))}
          </div>
          <div className="mt-3 space-y-1.5 border-t border-stone/30 pt-3 font-mono text-[11px] leading-relaxed text-stonelit">
            <p>{rich("^Chests^ give one item from three. ~Some bite.~ ~Traps~ are red. Look before you step.")}</p>
            <p>{rich("Every run leaves *bones*. Spend them at the *Bone Altar* on new heroes and gifts for Endless.")}</p>
            <p>{rich("Every run builds your hero's *proficiency*, which unlocks new ^weapons^ to carry.")}</p>
            <p>{rich("=Phone:= swipe to walk and turn, or switch to the pad. =Keyboard:= _WASD_, _Q/E_ to turn, _Space_ to strike, _F_ for your ability, _M_ for the map.")}</p>
          </div>
        </>
      )}
      <button
        onClick={() => setPage(page === 0 ? 1 : 0)}
        className="dd-pixbtn mt-4 w-full py-2.5 font-pixel text-[10px] tracking-widest"
        style={{ color: "#ffb457" }}
      >
        {page === 0 ? "MORE ▸" : "◂ HOW TO PLAY"}
      </button>
    </div>
  );
}

export function Settings({ dateKey, onDateChange, soundOn, onToggleSound }: { dateKey: string; onDateChange: (k: string) => void; soundOn: boolean; onToggleSound: () => void }) {
  const [controls, setControls] = useState<string>(() => {
    try {
      return localStorage.getItem("dd.controls") ?? (window.matchMedia?.("(pointer: coarse)").matches ? "swipe" : "pad");
    } catch {
      return "pad";
    }
  });
  const [turn, setTurn] = useState<TurnMode>(getTurnMode);
  const setMode = (m: "swipe" | "pad") => {
    setControls(m);
    try {
      localStorage.setItem("dd.controls", m);
    } catch {
      /* storage unavailable */
    }
  };
  return (
    <div>
      <PixTitle color="#ffb457">
        <span className="text-[15px]">SETTINGS</span>
      </PixTitle>
      <div className="mt-4 space-y-3">
        <ShareDataToggle />
        <button onClick={onToggleSound} className="dd-pixbtn flex w-full items-center justify-between px-4 py-3 font-pixel text-[10px] tracking-widest text-bone">
          SOUND
          <span className="inline-flex items-center gap-2">
            {soundOn ? <IconSound className="h-4 w-4 text-lantern" /> : <IconMute className="h-4 w-4 text-stonelit" />}
            {soundOn ? "ON" : "OFF"}
          </span>
        </button>
        <div>
          <p className="mb-1.5 font-pixel text-[9px] tracking-widest text-stonelit">TOUCH CONTROLS</p>
          <div className="grid grid-cols-2 gap-2">
            {(["swipe", "pad"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="dd-pixbtn py-3 font-pixel text-[10px] tracking-widest"
                style={{ color: controls === m ? "#ffb457" : "#6b7683", borderColor: controls === m ? "#ffb45788" : undefined }}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 font-pixel text-[9px] tracking-widest text-stonelit">SWIPE TURNING</p>
          <div className="grid grid-cols-2 gap-2">
            {(["standard", "inverted"] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setTurnMode(m);
                  setTurn(m);
                }}
                className="dd-pixbtn py-3 font-pixel text-[10px] tracking-widest"
                style={{ color: turn === m ? "#ffb457" : "#6b7683" }}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        {DEBUG && (
        <div className="border-t border-stone/30 pt-3">
          <p className="mb-1.5 font-pixel text-[9px] tracking-widest text-stonelit">DATE (TESTING)</p>
          <div className="flex gap-2">
            <input
              type="date"
              value={dateKey}
              onChange={(e) => onDateChange(e.target.value || todayKey())}
              className="dd-pixbtn min-w-0 flex-1 bg-void/70 px-3 py-2 font-mono text-xs text-bone outline-none [color-scheme:dark]"
            />
            <button onClick={() => onDateChange(todayKey())} className="dd-pixbtn px-3 py-2 font-pixel text-[9px] tracking-wider text-stonelit">
              TODAY
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}

/** The Gauntlet button with its own countdown and locked card, for menus other than the daily title. */
export function GauntletEntry({ dateKey, onGauntlet }: { dateKey: string; onGauntlet: () => void }) {
  const [now, setNow] = useState(() => new Date());
  const [card, setCard] = useState(false);
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(t);
  }, []);
  const gOpen = isSunday(dateKey);
  const gDone = gOpen ? dayResult(runKey(dateKey, "gauntlet")) : null;
  return (
    <>
      <button
        onClick={gOpen ? onGauntlet : () => setCard(true)}
        className="dd-gauntlet group relative flex w-full items-center justify-center gap-2 overflow-hidden px-3 py-2.5"
      >
        {gOpen ? <span className="font-pixel text-[12px] text-[#ff5a4a]">⚔</span> : <IconLock className="h-3.5 w-3.5 text-[#ff5a4a]" />}
        <span className="font-pixel text-[12px] tracking-[0.18em] text-[#ff6a5a]" style={{ textShadow: "2px 2px 0 #07090c" }}>
          THE GAUNTLET
        </span>
        <span
          className={`ml-1 border-2 border-[#07090c] px-1.5 py-0.5 font-pixel text-[9px] tracking-wider ${gOpen && !gDone ? "dd-blink-soft" : ""}`}
          style={{ background: "#2a0806", color: "#ff3b2f", boxShadow: "inset 0 0 0 1px #7a1a14", textShadow: "1px 1px 0 #07090c" }}
        >
          {gOpen ? (gDone ? (gDone.won ? "SURVIVED" : "FELL") + " · PRACTICE" : `CLOSES ${countdown(gauntletClosesIn(now)).toUpperCase()}`) : countdown(gauntletOpensIn(now, dateKey)).toUpperCase()}
        </span>
      </button>
      {card && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/80 p-3 backdrop-blur-[2px] sm:items-center" onClick={() => setCard(false)}>
          <PixPanel scale={3} className="dd-pop max-h-[86vh] w-full max-w-sm overflow-y-auto px-2 py-1 dd-scroll" onClick={(e) => e.stopPropagation()}>
            <GauntletCard opensIn={countdown(gauntletOpensIn(now, dateKey)).toUpperCase()} />
            <button onClick={() => setCard(false)} className="dd-pixbtn mt-5 w-full py-3 font-pixel text-[10px] tracking-widest text-bone">
              I'LL BE BACK
            </button>
          </PixPanel>
        </div>
      )}
    </>
  );
}
