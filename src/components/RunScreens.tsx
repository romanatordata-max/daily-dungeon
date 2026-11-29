// Endless runs (preview): the title, the character pick, the breather between floors, and the end of the run.
import { CLASSES, CLASS_ORDER, ITEMS } from "../game/content";
import { useState } from "react";
import { THEMES, bandFor, modSlot, relicOf, rerollPrice, type RunCarry, type RunUpgrade, type ThemeId } from "../game/engine";
import { MODS, type ModId } from "../game/weekly";
import { TUNING } from "../game/tuning";
import type { ClassId } from "../game/types";
import { EmberField } from "./Atmosphere";
import { Logo } from "./Logo";
import { BonesLine, HI, ITEM_ICONS, MENU_ICONS, PixIcon, PixPanel, PixSlot, PixTitle, WEAPON_ICONS, rich, BackBtn } from "./pix";
import { HERO_PRICE, PERKS, bones as bonesHeld, buyHero, buyPerk, heroUnlocked, perkPrice, perkRank, runPerks, type PerkId } from "../game/bones";
import { RelicSprite } from "./RelicArt";
import { GauntletEntry, HowToPlay, Settings } from "./Title";
import { ProfPanel } from "./EndScreen";
import { PROF_MAX, levelFor, levelProgress, profXp, type ProfAward } from "../game/proficiency";

export interface RunState {
  seed: string;
  cls: ClassId;
  floor: number;
  theme: ThemeId;
  bag: ThemeId[];
  /** One pseudo date per floor, which picks that floor's relic. */
  dateKey: string;
  carry: RunCarry | null;
  relics: string[];
  kills: number;
  turns: number;
  /** The run's modifier order: one strikes halfway through each depth band and on its last floor. */
  mods: ModId[];
  /** The floor just cleared: was its relic snatched from under the guardian? */
  lastSnatch?: { xp: number; gold: number } | null;
}

/** The modifier on a floor of this run, if any (floors 5, 10, 15, ...). */
export function modForFloor(run: { mods: ModId[] }, floor: number): ModId | null {
  const n = modSlot(floor);
  return n === null ? null : run.mods[n % run.mods.length];
}

const BEST = "oldmaw.endless.best.v1";

export function loadBest(): { floor: number; cls: ClassId } | null {
  try {
    return JSON.parse(localStorage.getItem(BEST) || "null");
  } catch {
    return null;
  }
}

/** Save the deepest floor reached. Returns true for a new record. */
export function saveBest(floor: number, cls: ClassId): boolean {
  const b = loadBest();
  if (b && b.floor >= floor) return false;
  try {
    localStorage.setItem(BEST, JSON.stringify({ floor, cls }));
  } catch {
    /* fine */
  }
  return true;
}

function Shell({ children, glow = "rgba(255,160,70,0.13)" }: { children: React.ReactNode; glow?: string }) {
  return (
    <div className="relative flex min-h-full flex-col overflow-hidden bg-void dd-grain">
      <EmberField accent="#ffb457" density={30} />
      <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(ellipse 80% 45% at 50% 25%, ${glow}, transparent 70%)` }} />
      <div className="pointer-events-none absolute inset-0 dd-scan opacity-35" />
      <div className="relative mx-auto flex w-full max-w-sm flex-1 flex-col px-5 pb-8 pt-10">{children}</div>
    </div>
  );
}

const bigBtn = "dd-descend relative flex w-full items-center justify-center overflow-hidden py-3.5";

export function RunTitle({
  saved,
  onContinue,
  onBegin,
  onDaily,
  onGauntlet,
  onTrophies,
  onAltar,
  trophyCount,
  dateKey,
  dailyDone,
  onDateChange,
  soundOn,
  onToggleSound,
}: {
  saved: { floor: number; cls: ClassId; where: "play" | "between" } | null;
  onContinue: () => void;
  onBegin: () => void;
  onDaily: () => void;
  onGauntlet: () => void;
  onTrophies: () => void;
  onAltar: () => void;
  trophyCount: number;
  dateKey: string;
  dailyDone: boolean;
  onDateChange: (k: string) => void;
  soundOn: boolean;
  onToggleSound: () => void;
}) {
  const [card, setCard] = useState<null | "how" | "settings">(null);
  return (
    <Shell>
      <div className="dd-rise text-center">
        <Logo className="mx-auto w-[250px] max-w-full" />
        <p className="mt-5 font-mono text-[12.5px] leading-relaxed text-[#a9b4be]">
          <span className="block">{rich("One _lantern_.")}</span>
          <span className="block">
            {rich("One ^relic^ a floor.")}
          </span>
          <span className="block">
            {rich("How *deep* can you go?", HI.bone)}
          </span>
        </p>
      </div>

      <div className="flex-1 py-4" />

      <div className="dd-rise space-y-2.5" style={{ animationDelay: "180ms" }}>
        {saved && (
          <button onClick={onContinue} className={bigBtn}>
            <span className="relative flex flex-col items-center">
              <span className="font-pixel text-[18px] tracking-[0.16em] text-[#ffb457]" style={{ textShadow: "2px 2px 0 #07090c" }}>
                CONTINUE DESCENT
              </span>
              <span className="mt-1 font-pixel text-[8px] tracking-[0.25em]" style={{ color: CLASSES[saved.cls].accent }}>
                {CLASSES[saved.cls].name.toUpperCase()} · FLOOR {saved.where === "between" ? `${saved.floor} CLEARED` : saved.floor}
              </span>
            </span>
          </button>
        )}
        <button onClick={onBegin} className={saved ? "dd-pixbtn w-full py-3 font-pixel text-[11px] tracking-[0.18em] text-bone" : bigBtn}>
          {saved ? (
            "NEW RUN"
          ) : (
            <span className="relative font-pixel text-[20px] tracking-[0.18em] text-[#ffb457]" style={{ textShadow: "2px 2px 0 #07090c" }}>
              BEGIN A RUN
            </span>
          )}
        </button>
        <button
          onClick={onDaily}
          className="dd-pixbtn flex w-full items-center justify-center gap-2 px-3 py-2.5 font-pixel text-[11px] tracking-[0.18em]"
          style={{ color: HI.frost, background: "linear-gradient(#18253a, #101826)", boxShadow: "inset 0 0 0 2px #2c4a78, inset 0 3px 0 #3d6aa8, inset 0 -3px 0 #0b1220", textShadow: "1px 1px 0 #07090c" }}
        >
          DAILY DESCENT
          {dailyDone && (
            <span className="ml-1 border-2 border-[#07090c] bg-[#0b0d10] px-1.5 py-0.5 text-[8px]" style={{ color: "#8f9aa6" }}>
              DONE · PRACTICE
            </span>
          )}
        </button>
        <GauntletEntry dateKey={dateKey} onGauntlet={onGauntlet} />
        <div className="flex justify-center gap-3 pt-1">
          {(
            [
              ["bones", "The Bone Altar", onAltar],
              ["trophy", "Trophy cabinet", onTrophies],
              ["help", "How to play", () => setCard("how")],
              ["settings", "Settings", () => setCard("settings")],
            ] as const
          ).map(([icon, label, go]) => (
            <button key={icon} onClick={go} title={label} aria-label={label} className="dd-pixbtn relative flex h-[52px] w-[52px] items-center justify-center">
              <PixIcon rows={MENU_ICONS[icon]} size={28} />
              {icon === "bones" && bonesHeld() > 0 && (
                <span className="absolute -right-1.5 -top-1.5 border-2 border-[#07090c] bg-[#1c2026] px-1 font-pixel text-[8px] leading-[12px] text-bone" style={{ boxShadow: "inset 0 0 0 1px #8f9aa6" }}>
                  {bonesHeld()}
                </span>
              )}
              {icon === "trophy" && trophyCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 border-2 border-[#07090c] bg-[#2a2116] px-1 font-pixel text-[8px] leading-[12px] text-gold" style={{ boxShadow: "inset 0 0 0 1px #c9922e" }}>
                  {trophyCount}
                </span>
              )}
            </button>
          ))}
        </div>
        <p className="pt-1 text-center font-mono text-[10px] leading-snug text-[#6b7683]">
          {rich("Every floor is new. Take its ^relic^, reach the rope, drop deeper. What you carry comes with you. ~Die and it's over.~", HI.bone)}
        </p>
        <p className="pt-1 text-center font-mono text-[10px] text-[#6b7683]">
          A game by{" "}
          <a href="https://david-roman-portfolio.vercel.app" target="_blank" rel="noopener" className="text-[#c8ced4] underline decoration-[#4a545c] underline-offset-2">
            David Roman
          </a>
        </p>
      </div>
      {card && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/80 p-3 backdrop-blur-[2px] sm:items-center" onClick={() => setCard(null)}>
          <PixPanel scale={3} className="dd-pop max-h-[86vh] w-full max-w-sm overflow-y-auto px-2 py-1 dd-scroll" onClick={(e) => e.stopPropagation()}>
            {card === "how" ? <HowToPlay /> : <Settings dateKey={dateKey} onDateChange={onDateChange} soundOn={soundOn} onToggleSound={onToggleSound} />}
            <button onClick={() => setCard(null)} className="dd-pixbtn mt-5 w-full py-3 font-pixel text-[10px] tracking-widest text-bone">
              {card === "how" ? "GOT IT" : "DONE"}
            </button>
          </PixPanel>
        </div>
      )}
    </Shell>
  );
}

export function ClassPick({ onPick, onBack, onLocked }: { onPick: (c: ClassId) => void; onBack: () => void; onLocked: () => void }) {
  const best = loadBest();
  return (
    <Shell>
      <BackBtn onClick={onBack} />
      <div className="mt-3 text-center">
        <PixTitle color={HI.bone}>
          <span className="text-[18px]">CHOOSE WHO GOES DOWN</span>
        </PixTitle>
      </div>
      <div className="mt-4 space-y-2.5">
        {CLASS_ORDER.map((c, i) => {
          const d = CLASSES[c];
          const [pName] = d.passive.split(" — ");
          const locked = !heroUnlocked(c);
          if (locked)
            return (
              <button key={c} onClick={onLocked} className="dd-rise block w-full text-left transition-transform active:translate-y-px" style={{ animationDelay: `${60 + i * 60}ms` }}>
                <PixPanel scale={2} className="hover:brightness-110">
                  <div className="flex items-center gap-3 px-1" style={{ filter: "grayscale(0.85) brightness(0.6)" }}>
                    <PixSlot size={52} ring={d.accentDim}>
                      <PixIcon rows={WEAPON_ICONS[c]} size={30} />
                    </PixSlot>
                    <div className="min-w-0 flex-1">
                      <span className="font-display text-[16px] leading-none" style={{ color: d.accent, textShadow: "2px 2px 0 #07090c" }}>
                        {d.name.toUpperCase()}
                      </span>
                      <p className="mt-1 font-lore text-[12.5px] italic leading-snug text-[#8f9aa6]">{d.blurb}</p>
                    </div>
                  </div>
                  <p className="mt-1.5 flex items-center justify-center gap-1.5 px-1 font-pixel text-[8px] tracking-widest text-[#c8ced4]">
                    <PixIcon rows={MENU_ICONS.bones} size={12} /> LOCKED · {HERO_PRICE[c]} BONES AT THE ALTAR
                  </p>
                </PixPanel>
              </button>
            );
          return (
            <button key={c} onClick={() => onPick(c)} className="dd-rise block w-full text-left transition-transform active:translate-y-px" style={{ animationDelay: `${60 + i * 60}ms` }}>
              <PixPanel scale={2} className="hover:brightness-125">
                <div className="flex items-center gap-3 px-1">
                  <PixSlot size={52} ring={d.accent}>
                    <PixIcon rows={WEAPON_ICONS[c]} size={30} />
                  </PixSlot>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-[16px] leading-none" style={{ color: d.accent, textShadow: "2px 2px 0 #07090c" }}>
                        {d.name.toUpperCase()}
                      </span>
                      <span className="font-pixel text-[8px] tracking-wider text-[#8f9aa6]">
                        <span style={{ color: HI.blood }}>{d.hp}</span> HP · <span style={{ color: d.accent }}>{d.dmg}</span> DMG
                      </span>
                    </p>
                    <p className="mt-1 font-mono text-[10.5px] leading-snug text-[#a9b4be]">
                      {d.ability} · {pName}
                    </p>
                    {(() => {
                      const xp = profXp(c);
                      const lv = levelFor(xp);
                      return (
                        <span className="mt-1.5 flex items-center gap-2">
                          <span className="font-pixel text-[7px] tracking-widest text-[#8f9aa6]">PROF</span>
                          <span className="font-display text-[12px] leading-none" style={{ color: d.accent }}>
                            {lv}
                          </span>
                          <span className="h-[5px] flex-1 border border-[#07090c] bg-[#0b0d10]">
                            <span className="block h-full" style={{ width: `${lv >= PROF_MAX ? 100 : Math.round(levelProgress(xp) * 100)}%`, background: d.accent }} />
                          </span>
                        </span>
                      );
                    })()}
                    <p className="mt-0.5 font-lore text-[12.5px] italic leading-snug text-[#8f9aa6]">{d.blurb}</p>
                  </div>
                </div>
              </PixPanel>
            </button>
          );
        })}
      </div>
      <div className="dd-rise mt-6 text-center" style={{ animationDelay: "320ms" }}>
        <PixTitle color="#8f9aa6">
          <span className="text-[9px] tracking-[0.3em]">DEEPEST YOU HAVE BEEN</span>
        </PixTitle>
        <p className="mt-2 font-display text-[32px] leading-none" style={{ color: best ? HI.gold : "#4a545c", textShadow: "3px 3px 0 #07090c" }}>
          {best ? `FLOOR ${best.floor}` : "—"}
        </p>
        {best && <p className="mt-1.5 font-mono text-[10.5px] text-[#8f9aa6]">as the {CLASSES[best.cls].name}</p>}
      </div>
    </Shell>
  );
}

function CarryPanel({ run }: { run: RunState }) {
  const c = run.carry;
  if (!c) return null;
  const d = CLASSES[run.cls];
  return (
    <PixPanel scale={2} className="mt-4">
      <div className="grid grid-cols-4 py-2 text-center">
        {(
          [
            ["HEALTH", `${c.hp}/${c.maxHp}`, HI.blood],
            ["DAMAGE", c.dmg, d.accent],
            ["LEVEL", c.level, HI.gold],
            ["LIGHT", c.lantern, HI.amber],
          ] as const
        ).map(([k, v, col], i) => (
          <div key={k} className={`flex flex-col items-center justify-center gap-2 text-[7px] leading-none ${i ? "border-l-2 border-[#0b0d10]" : ""}`}>
            <PixTitle color="#8f9aa6">
              <span className="text-[7px]">{k}</span>
            </PixTitle>
            <p className="font-display text-[16px] leading-none" style={{ color: col, textShadow: "2px 2px 0 #07090c" }}>
              {v}
            </p>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-2 border-t-2 border-[#0b0d10] py-2">
        {c.items.map((it, i) => (
          <PixSlot key={i} size={40} ring={it ? ITEMS[it.id].accent : undefined}>
            {it ? <PixIcon rows={ITEM_ICONS[it.id]} size={22} /> : null}
          </PixSlot>
        ))}
      </div>
    </PixPanel>
  );
}

function RelicRow({ keys }: { keys: string[] }) {
  if (!keys.length) return <p className="mt-2 text-center font-mono text-[10.5px] text-[#6b7683]">No relics this run.</p>;
  return (
    <div className="mt-2 flex flex-wrap justify-center gap-2">
      {keys.map((k, i) => (
        <div key={k + i} title={relicOf({ dateKey: k, mode: "endless" }).name} className="flex flex-col items-center">
          <RelicSprite relic={relicOf({ dateKey: k, mode: "endless" })} size={40} />
          <span className="mt-0.5 font-pixel text-[7px] text-[#6b7683]">{i + 1}</span>
        </div>
      ))}
    </div>
  );
}

/** The breather between floors: what you found, what you carry, and the way down. */
export function FloorCleared({ run, next, choices, onBuy, onReroll, onDescend, onSaveQuit }: { run: RunState; next: ThemeId; choices: RunUpgrade[]; onBuy: (u: RunUpgrade) => void; onReroll: (times: number) => void; onDescend: () => void; onSaveQuit: () => void }) {
  const [bought, setBought] = useState<number[]>([]);
  const [rolls, setRolls] = useState(0);
  const discount = runPerks().discount;
  const rollPrice = rerollPrice(run.floor + 1, rolls, discount);
  const gold = run.carry?.gold ?? 0;
  const nextMod = modForFloor(run, run.floor + 1);
  const got = relicOf({ dateKey: run.relics[run.relics.length - 1], mode: "endless" });
  const healed = run.carry ? Math.min(run.carry.maxHp - run.carry.hp, Math.ceil(run.carry.maxHp * TUNING.restHeal)) : 0;
  return (
    <Shell>
      <div className="dd-pop text-center">
        <PixTitle color="#8f9aa6">
          <span className="text-[9px] tracking-[0.3em]">FLOOR {run.floor} · {THEMES[run.theme].name.toUpperCase()}</span>
        </PixTitle>
        <h2 className="mt-2 font-display text-[32px] leading-none" style={{ color: HI.gold, textShadow: "3px 3px 0 #07090c" }}>
          CLEARED
        </h2>
        <div className="mt-2 flex justify-center" style={{ filter: "drop-shadow(0 0 16px rgba(255,201,77,0.45))" }}>
          <RelicSprite relic={got} size={60} />
        </div>
        <p className="mt-2 font-mono text-[11.5px] text-[#c8ced4]">
          {rich(run.lastSnatch ? `You snatched ^${got.name}^ from under its guardian.` : `You took ^${got.name}^.`)}
        </p>
        {run.lastSnatch && <SnatchNote xp={run.lastSnatch.xp} gold={run.lastSnatch.gold} />}
      </div>

      <CarryPanel run={run} />
      <p className="mt-2 text-center font-mono text-[10.5px] text-[#8f9aa6]">{rich(healed > 0 ? `You rest on the way down: ~${healed}~ health back.` : `You rest on the way down. Nothing to mend.`)}</p>


      <div className="mt-5">
        <div className="flex items-center justify-between px-1">
          <PixTitle color={HI.amber}>
            <span className="text-[10px] tracking-[0.25em]">THE PEDLAR ON THE ROPE</span>
            {discount > 0 && <span className="ml-2 text-[9px] text-[#9fc48a]">−{Math.round(discount * 100)}%</span>}
          </PixTitle>
          <span className="border-2 border-[#07090c] bg-[#2a2116] px-2 py-0.5 font-pixel text-[11px] text-[#ffd27a]" style={{ boxShadow: "inset 0 0 0 1px #c9922e" }}>
            ◆ {gold}
          </span>
        </div>
        <div className="mt-2 space-y-2">
          {choices.map((u, i) => {
            const accent = u.kind === "hp" ? HI.blood : u.kind === "xp" ? "#9fd8ff" : u.kind === "dmg" ? HI.amber : ITEMS[u.item].accent;
            const done = bought.includes(i);
            const can = !done && gold >= u.price;
            return (
              <button
                key={i}
                disabled={!can}
                onClick={() => {
                  onBuy(u);
                  setBought([...bought, i]);
                }}
                className="flex w-full items-center gap-3 border-2 border-[#07090c] bg-[#1c2026] p-1.5 text-left transition-[filter,transform] hover:brightness-125 active:translate-y-px disabled:hover:brightness-100"
                style={{ boxShadow: "inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10", opacity: done ? 0.45 : can ? 1 : 0.7 }}
              >
                <PixSlot size={46} ring={accent}>
                  {u.kind === "item" ? (
                    <PixIcon rows={ITEM_ICONS[u.item]} size={26} />
                  ) : (
                    <span className="font-pixel text-[14px]" style={{ color: accent, textShadow: "1px 1px 0 #07090c" }}>
                      {u.kind === "hp" ? "♥" : u.kind === "xp" ? "XP" : "⚔"}
                    </span>
                  )}
                </PixSlot>
                <span className="min-w-0 flex-1">
                  <span className="font-display text-[16px] leading-tight" style={{ color: accent, textShadow: "1px 1px 0 #120a07" }}>
                    {u.name}
                  </span>
                  <span className="mt-0.5 block font-mono text-[10.5px] leading-snug text-[#d8dde2]/80">{u.line}</span>
                </span>
                <span
                  className="shrink-0 border-2 border-[#07090c] px-1.5 py-1 font-pixel text-[10px]"
                  style={{ background: done ? "#1c2026" : can ? "#2a2116" : "#2a0806", color: done ? "#8f9aa6" : can ? "#ffd27a" : "#ff6a5c" }}
                >
                  {done ? "BOUGHT" : `◆ ${u.price}`}
                </span>
              </button>
            );
          })}
        </div>
        <button
          disabled={gold < rollPrice}
          onClick={() => {
            onReroll(rolls);
            setRolls(rolls + 1);
            setBought([]);
          }}
          className="dd-pixbtn mt-2 flex w-full items-center justify-center gap-2 py-2 font-pixel text-[10px] tracking-widest text-[#ffd27a] disabled:opacity-50"
        >
          <span>REROLL</span>
          <span style={{ color: gold < rollPrice ? "#ff6a5c" : "#ffd27a" }}>◆ {rollPrice}</span>
        </button>
        <p className="mt-1.5 text-center font-mono text-[10px] text-[#6b7683]">{rich("Kills drop ^gold^. Buy what you can afford, reroll what's on offer, or move on.", HI.bone)}</p>
      </div>

      <div className="mt-auto pt-5">
        {bandFor(run.floor + 1).from === run.floor + 1 && (
          <p className="mb-1.5 text-center">
            <PixTitle color={BAND_COLOR[bandFor(run.floor + 1).id]}>
              <span className="text-[11px] tracking-[0.3em]">DOWN INTO {bandFor(run.floor + 1).name.toUpperCase()}</span>
            </PixTitle>
          </p>
        )}
        <p className="mb-2 text-center font-mono text-[10.5px] italic text-[#a9b4be]">
          Below: <span style={{ color: HI.amber }}>{THEMES[next].name}</span>. {THEMES[next].line}
        </p>
        {nextMod && (
          <p className="mb-2 text-center font-mono text-[10.5px] leading-snug" style={{ color: MODS[nextMod].accent }}>
            <span className="font-pixel text-[9px] tracking-widest">{MODS[nextMod].name.toUpperCase()}</span> · {rich(MODS[nextMod].blurb.replace(" this week", " down there"))}
          </p>
        )}
        <button onClick={onDescend} className={bigBtn}>
          <span className="relative font-pixel text-[18px] tracking-[0.18em] text-[#ffb457]" style={{ textShadow: "2px 2px 0 #07090c" }}>
            DROP TO FLOOR {run.floor + 1}
          </span>
        </button>
        <button onClick={onSaveQuit} className="dd-pixbtn mt-2 w-full py-2.5 font-pixel text-[10px] tracking-widest text-[#ffd27a]">
          SAVE &amp; QUIT
        </button>
      </div>
    </Shell>
  );
}

/** The run is over. */
export function RunOver({ run, cause, record, prof, bones, onAgain, onTitle }: { run: RunState; cause: string; record: boolean; prof: ProfAward; bones: number; onAgain: () => void; onTitle: () => void }) {
  const d = CLASSES[run.cls];
  return (
    <Shell glow="rgba(232,56,47,0.14)">
      <div className="dd-pop text-center">
        <PixTitle color="#8f9aa6">
          <span className="text-[9px] tracking-[0.3em]">THE {d.name.toUpperCase()} FELL ON</span>
        </PixTitle>
        <h2 className="mt-2 font-display text-[40px] leading-none" style={{ color: "#e8382f", textShadow: "3px 3px 0 #07090c" }}>
          FLOOR {run.floor}
        </h2>
        <p className="mt-2 font-mono text-[11px] text-[#c8ced4]">{cause}</p>
        {record && (
          <span className="mt-3 inline-block border-2 border-[#07090c] bg-[#2a2116] px-2.5 py-1" style={{ boxShadow: "inset 0 2px 0 #c9922e" }}>
            <PixTitle color={HI.gold}>
              <span className="text-[9px]">NEW DEEPEST RUN</span>
            </PixTitle>
          </span>
        )}
      </div>

      <PixPanel scale={2} className="mt-5">
        <div className="grid grid-cols-3 py-2 text-center">
          {(
            [
              ["FLOORS", run.floor - 1, HI.gold],
              ["KILLS", run.kills, "#ff8b7d"],
              ["TURNS", run.turns, HI.bone],
            ] as const
          ).map(([k, v, col], i) => (
            <div key={k} className={`flex flex-col items-center justify-center gap-2 text-[7px] leading-none ${i ? "border-l-2 border-[#0b0d10]" : ""}`}>
              <PixTitle color="#8f9aa6">
                <span className="text-[7px]">{k}</span>
              </PixTitle>
              <p className="font-display text-[16px] leading-none" style={{ color: col, textShadow: "2px 2px 0 #07090c" }}>
                {v}
              </p>
            </div>
          ))}
        </div>
      </PixPanel>

      <ProfPanel prof={prof} />
      {bones > 0 && <BonesLine n={bones} />}
      <p className="mt-1.5 text-center font-mono text-[10px] leading-snug text-[#6b7683]">
        {rich("Endless runs earn *proficiency* by the floor. A *Daily Descent* or the ~Gauntlet~ pays far more in one go.", HI.bone)}
      </p>

      <div className="mt-4">
        <PixTitle color="#8f9aa6">
          <span className="block text-center text-[8px] tracking-[0.25em]">RELICS YOU CARRIED</span>
        </PixTitle>
        <RelicRow keys={run.relics} />
      </div>

      <div className="mt-auto space-y-2 pt-6">
        <button onClick={onAgain} className={bigBtn}>
          <span className="relative font-pixel text-[18px] tracking-[0.18em] text-[#ffb457]" style={{ textShadow: "2px 2px 0 #07090c" }}>
            NEW RUN
          </span>
        </button>
        <button onClick={onTitle} className="dd-pixbtn w-full py-3 font-pixel text-[10px] tracking-widest text-bone">
          MENU
        </button>
      </div>
    </Shell>
  );
}

/** The relic was snatched with its guardian still standing: what the nerve paid. */
export function SnatchNote({ xp, gold, bones }: { xp: number; gold?: number; bones?: number }) {
  const parts = [`+${xp} XP for nerve`, gold ? `+${gold} gold` : "", bones ? `+${bones} bones` : ""].filter(Boolean);
  return (
    <span className="mt-2 inline-flex items-center gap-2 border-2 border-[#07090c] bg-[#2a2116] px-2.5 py-1" style={{ boxShadow: "inset 0 2px 0 #c9922e" }}>
      <span className="font-pixel text-[9px] tracking-widest" style={{ color: HI.gold }}>
        SNATCHED
      </span>
      <span className="font-mono text-[10.5px] text-[#d8dde2]">{parts.join(" · ")}</span>
    </span>
  );
}

const BAND_COLOR = { mouth: HI.amber, throat: "#c8d2da", gut: "#9fd86a" } as const;

const HEART = ["", ".kk...kk", "kRRk.kRRk", "kRRRkRRrk", "kRRRRRRrk", ".kRRRRrk", "..kRRrk", "...krk", "....k"];

const ALTAR_LINES = [
  "Bones. Everyone leaves me bones. Leave them here and I'll give you something back.",
  "You keep coming down. I keep what falls off. That seems fair.",
  "Every one of these was somebody's last good idea.",
  "Put them on the stone. Gently. Some of them were friends of mine.",
  "I'm not generous. I'm patient. There's a difference.",
];

/** The Bone Altar: spend what the runs leave behind on heroes and on gifts for Endless. */
export function BoneAltar({ onBack, onBuy }: { onBack: () => void; onBuy: (what: string, price: number) => void }) {
  const [, bump] = useState(0);
  const [line] = useState(() => ALTAR_LINES[Math.floor(Math.random() * ALTAR_LINES.length)]);
  const have = bonesHeld();
  const chip = (price: number | null, done: boolean) => (
    <span
      className="shrink-0 border-2 border-[#07090c] px-1.5 py-1 font-pixel text-[10px]"
      style={{ background: done ? "#1c2026" : price !== null && have >= price ? "#2a2116" : "#2a0806", color: done ? "#8f9aa6" : price !== null && have >= price ? HI.bone : "#ff6a5c" }}
    >
      {done ? "OWNED" : `${price} B`}
    </span>
  );
  const rowCls = "flex w-full items-center gap-3 border-2 border-[#07090c] bg-[#1c2026] p-1.5 text-left transition-[filter,transform] hover:brightness-125 active:translate-y-px disabled:hover:brightness-100";
  const rowStyle = { boxShadow: "inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10" };
  return (
    <Shell glow="rgba(239,227,200,0.10)">
      <BackBtn onClick={onBack} />
      <div className="mt-2 text-center">
        <PixTitle color={HI.bone}>
          <span className="text-[18px]">THE BONE ALTAR</span>
        </PixTitle>
        <div className="mt-3 flex justify-center">
          <span className="inline-flex items-center gap-2 border-2 border-[#07090c] bg-[#1c2026] px-2.5 py-1" style={{ boxShadow: "inset 0 0 0 1px #8f9aa6" }}>
            <PixIcon rows={MENU_ICONS.bones} size={18} />
            <span className="font-display text-[18px] leading-none text-bone">{have}</span>
          </span>
        </div>
        <p className="mx-auto mt-3 max-w-[320px] font-lore text-[13.5px] italic leading-snug text-[#c8ced4]">"{line}"</p>
        <p className="mt-1 font-pixel text-[8px] tracking-[0.3em] text-[#8f9aa6]">— OLD MAW</p>
      </div>

      <div className="mt-5">
        <PixTitle color={HI.amber}>
          <span className="px-1 text-[10px] tracking-[0.25em]">WHO ELSE GOES DOWN</span>
        </PixTitle>
        <div className="mt-2 space-y-2">
          {(Object.keys(HERO_PRICE) as ClassId[]).map((c) => {
            const d = CLASSES[c];
            const price = HERO_PRICE[c]!;
            const done = heroUnlocked(c);
            const can = !done && have >= price;
            return (
              <button
                key={c}
                disabled={!can}
                onClick={() => {
                  if (buyHero(c)) {
                    onBuy(`hero:${c}`, price);
                    bump((n) => n + 1);
                  }
                }}
                className={rowCls}
                style={{ ...rowStyle, opacity: done ? 0.6 : can ? 1 : 0.8 }}
              >
                <PixSlot size={46} ring={d.accent}>
                  <PixIcon rows={WEAPON_ICONS[c]} size={26} />
                </PixSlot>
                <span className="min-w-0 flex-1">
                  <span className="font-display text-[16px] leading-tight" style={{ color: d.accent, textShadow: "1px 1px 0 #120a07" }}>
                    {d.name}
                  </span>
                  <span className="mt-0.5 block font-mono text-[10.5px] leading-snug text-[#d8dde2]/80">
                    {d.ability} · {d.passive.split(" — ")[0]}. {d.blurb}
                  </span>
                </span>
                {chip(price, done)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <PixTitle color={HI.amber}>
          <span className="px-1 text-[10px] tracking-[0.25em]">GIFTS FOR THE DEEP</span>
        </PixTitle>
        <div className="mt-2 space-y-2">
          {PERKS.map((p) => {
            const rank = perkRank(p.id as PerkId);
            const price = perkPrice(p.id as PerkId);
            const done = price === null;
            const can = !done && have >= price;
            return (
              <button
                key={p.id}
                disabled={!can}
                onClick={() => {
                  if (buyPerk(p.id)) {
                    onBuy(`perk:${p.id}:${rank + 1}`, price!);
                    bump((n) => n + 1);
                  }
                }}
                className={rowCls}
                style={{ ...rowStyle, opacity: done ? 0.6 : can ? 1 : 0.8 }}
              >
                <PixSlot size={46} ring={HI.bone}>
                  <PixIcon rows={p.id === "salve" ? ITEM_ICONS.salve : p.id === "hp" ? HEART : ITEM_ICONS.coin} size={24} />
                </PixSlot>
                <span className="min-w-0 flex-1">
                  <span className="font-display text-[16px] leading-tight text-bone" style={{ textShadow: "1px 1px 0 #120a07" }}>
                    {p.name}
                  </span>
                  <span className="mt-0.5 block font-mono text-[10.5px] leading-snug text-[#d8dde2]/80">{p.line}</span>
                  {p.prices.length > 1 && (
                    <span className="mt-1 flex gap-1">
                      {p.prices.map((_, i) => (
                        <span key={i} className="h-[6px] w-4 border border-[#07090c]" style={{ background: i < rank ? HI.bone : "#0b0d10" }} />
                      ))}
                    </span>
                  )}
                </span>
                {chip(price, done)}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-4 text-center font-mono text-[10px] leading-snug text-[#6b7683]">
        {rich("*Bones* come from every run: one a floor in Endless and five more every fifth floor, 10 for escaping a ^Daily Descent^, 25 for the ~Gauntlet~. Gifts only work in Endless, so the daily maze stays fair.", HI.bone)}
      </p>
    </Shell>
  );
}

/** First launch: ask before sending any play data. */
export function ConsentCard({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/80 p-3 pb-6 backdrop-blur-[2px] sm:items-center">
      <PixPanel scale={3} className="dd-pop w-full max-w-sm px-2 py-1">
        <PixTitle color="#ffb457">
          <span className="text-[15px]">HELP IMPROVE OLD MAW?</span>
        </PixTitle>
        <p className="mt-3 font-mono text-[11.5px] leading-relaxed text-[#c8ced4]">
          {rich("Share ^anonymous^ play data: how deep you get, how runs end, and whether you come back. It helps balance the game.", HI.bone)}
        </p>
        <p className="mt-2 font-mono text-[10.5px] leading-relaxed text-[#8f9aa6]">
          {rich("No names, no accounts, nothing that identifies you. Change it any time in =Settings=.", HI.bone)}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button onClick={() => onAnswer(false)} className="dd-pixbtn py-3 font-pixel text-[10px] tracking-widest text-stonelit">
            NO THANKS
          </button>
          <button onClick={() => onAnswer(true)} className="dd-pixbtn py-3 font-pixel text-[10px] tracking-widest text-bone" style={{ borderColor: "#ffb457", color: "#ffb457" }}>
            SURE
          </button>
        </div>
      </PixPanel>
    </div>
  );
}
