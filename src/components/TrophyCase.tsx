import { useState } from "react";
import { CLASSES, CLASS_ORDER } from "../game/content";
import { relicFor } from "../game/lore";
import { heroUnlocked } from "../game/bones";
import { relicOf } from "../game/engine";
import { gauntletWins } from "../game/history";
import { prettyDate } from "../game/rng";
import type { Trophy } from "../game/trophies";
import type { ClassId } from "../game/types";
import { EmberField } from "./Atmosphere";
import { HI, PixCloseBanner, PixIcon, PixPanel, PixSlot, PixTitle, WEAPON_ICONS, rich, skinPal, BackBtn } from "./pix";
import { RelicSprite } from "./RelicArt";
import { PROF_LEVELS, PROF_MAX, SKINS, levelFor, levelProgress, profXp } from "../game/proficiency";

const PER_ROW = 4;

/** The trophy cabinet: one iron shelf per class, each relic you brought up standing on it. */
export function TrophyCase({ trophies, onBack }: { trophies: Trophy[]; onBack: () => void }) {
  const [open, setOpen] = useState<Trophy | null>(null);
  const total = trophies.length;
  const gWins = gauntletWins();

  return (
    <div className="relative min-h-full overflow-y-auto bg-void dd-scroll dd-grain">
      <EmberField accent="#ffc94d" density={26} />
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse 90% 30% at 50% 0%, rgba(255,201,77,0.12), transparent 70%)" }} />
      <div className="pointer-events-none absolute inset-0 dd-scan opacity-35" />

      <div className="relative mx-auto w-full max-w-md px-4 pb-8 pt-6">
        <BackBtn onClick={onBack} />

        <header className="dd-rise mt-3 text-center">
          <PixTitle color={HI.gold}>
            <span className="text-[20px]">TROPHY CABINET</span>
          </PixTitle>
          <p className="mt-2 font-mono text-[11px] leading-relaxed text-[#a9b4be]">
            {rich("Every ^relic^ you bring out of a =Daily Descent= stands on the shelf of the hero who carried it. Every run, Endless included, builds that hero's *proficiency*, which unlocks new ^weapons^ to carry. *Cosmetic only.*", HI.bone)}
          </p>
          <div className="mt-3 inline-flex items-center gap-2 border-2 border-[#07090c] bg-[#1c2026] px-3 py-1.5" style={{ boxShadow: "inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10" }}>
            <span className="font-display text-[24px] leading-none" style={{ color: HI.gold, textShadow: "2px 2px 0 #07090c" }}>
              {total}
            </span>
            <PixTitle color="#a9b4be">
              <span className="text-[8px]">RELICS RECOVERED</span>
            </PixTitle>
          </div>
        </header>

        {/* the Gauntlet shelf: Sundays survived */}
        <PixPanel scale={2} className="dd-rise mt-5" style={{ animationDelay: "60ms", filter: "drop-shadow(0 0 10px rgba(232,56,47,0.25)) drop-shadow(0 3px 0 rgba(0,0,0,0.6))" }}>
          <div className="flex items-center justify-between px-1">
            <PixTitle color="#ff5a4a">
              <span className="text-[13px]">THE GAUNTLET</span>
            </PixTitle>
            <span className="font-pixel text-[9px] tracking-widest text-[#ff8b7d]">
              {gWins.length} SURVIVED
            </span>
          </div>
          {gWins.length ? (
            <div className="mt-2 flex flex-wrap items-end justify-center gap-3 border-t-2 border-[#3a1210] px-1 pb-1 pt-2">
              {gWins.map((g) => {
                const r = relicOf({ dateKey: g.date, mode: "gauntlet" });
                return (
                  <div key={g.date} className="flex w-[68px] flex-col items-center text-center" title={`${r.name} · ${prettyDate(g.date)}`}>
                    <div style={{ filter: "drop-shadow(0 0 8px rgba(232,56,47,0.45))" }}>
                      <RelicSprite relic={r} size={52} />
                    </div>
                    <span className="mt-1 font-pixel text-[7px] leading-tight tracking-wider text-[#c8ced4]">{r.name.toUpperCase()}</span>
                    <span className="mt-0.5 font-mono text-[8.5px] text-[#8f9aa6]">
                      {CLASSES[g.cls as ClassId]?.name ?? ""} · {g.turns}t
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-1.5 px-1 pb-1 font-mono text-[10.5px] leading-snug text-[#8f9aa6]">
              {rich("Every *Sunday* the deep doors open. The ~rarest relics~ wait behind them. None survived yet.", HI.bone)}
            </p>
          )}
        </PixPanel>

        <div className="mt-3 space-y-3">
          {CLASS_ORDER.filter((c) => heroUnlocked(c) || trophies.some((t) => t.cls === c)).map((cid: ClassId, i) => {
            const locked = !heroUnlocked(cid);
            const cls = CLASSES[cid];
            const list = trophies.filter((t) => t.cls === cid).sort((a, b) => (a.date < b.date ? -1 : 1));
            const rows = Math.max(1, Math.ceil(list.length / PER_ROW));
            const xp = profXp(cid);
            const lv = levelFor(xp);
            return (
              <PixPanel key={cid} scale={2} className="dd-rise" style={{ animationDelay: `${80 + i * 70}ms` }}>
                <div className="flex items-center gap-2.5 px-0.5">
                  <PixSlot size={40} ring={cls.accent}>
                    <PixIcon rows={WEAPON_ICONS[cid]} size={22} />
                  </PixSlot>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[16px] leading-none" style={{ color: cls.accent, textShadow: "2px 2px 0 #07090c" }}>
                      {cls.name}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-[#8f9aa6]">{cls.title}</p>
                    {locked && <p className="mt-0.5 font-pixel text-[7px] tracking-widest text-[#6b7683]">LOCKED IN ENDLESS · BONE ALTAR</p>}
                  </div>
                  <span className="border-2 border-[#07090c] bg-[#0b0d10] px-1.5 py-0.5 font-pixel text-[9px]" style={{ color: list.length ? HI.gold : "#6b7683" }}>
                    {list.length}
                  </span>
                </div>

                {/* proficiency: level, bar, and the weapons it unlocks */}
                <div className="mt-2 flex items-center gap-2 px-0.5">
                  <PixTitle color="#8f9aa6">
                    <span className="text-[7px]">PROFICIENCY</span>
                  </PixTitle>
                  <span className="font-display text-[16px] leading-none" style={{ color: cls.accent, textShadow: "2px 2px 0 #07090c" }}>
                    {lv}
                  </span>
                  <div className="relative h-[10px] flex-1 border-2 border-[#07090c] bg-[#0b0d10]">
                    <div className="absolute inset-y-0 left-0" style={{ width: `${levelProgress(xp) * 100}%`, background: `linear-gradient(180deg, ${cls.accent}, ${cls.accentDim})` }} />
                  </div>
                  <span className="font-pixel text-[7px] text-[#6b7683]">{lv >= PROF_MAX ? "MAX" : `${xp}/${PROF_LEVELS[lv]}`}</span>
                </div>
                <div className="mt-1.5 grid grid-cols-4 gap-1 px-0.5">
                  {SKINS[cid].map((k) => {
                    const have = lv >= k.level;
                    return (
                      <div key={k.id} className="flex flex-col items-center text-center" title={have ? k.name : `Unlocks at proficiency ${k.level}`}>
                        <PixSlot size={36} ring={have ? (k.pal.glow ?? cls.accent) : undefined} dim={!have}>
                          <span style={{ filter: have ? undefined : "grayscale(1) brightness(0.3)" }}>
                            <PixIcon rows={WEAPON_ICONS[cid]} pal={skinPal(cid, k)} size={20} />
                          </span>
                        </PixSlot>
                        <span className="mt-0.5 font-pixel text-[6.5px] leading-tight" style={{ color: have ? "#c8ced4" : "#4a545c" }}>
                          {have ? k.name.toUpperCase() : `LV ${k.level}`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2">
                  {Array.from({ length: rows }, (_, r) => {
                    const slice = list.slice(r * PER_ROW, r * PER_ROW + PER_ROW);
                    return (
                      <div key={r}>
                        <div className="grid h-[62px] grid-cols-4 items-end px-1">
                          {Array.from({ length: PER_ROW }, (_, k) => {
                            const t = slice[k];
                            if (!t) {
                              return (
                                <div key={k} className="flex h-full items-end justify-center pb-0.5">
                                  {list.length === 0 && k === 0 && r === 0 ? null : <span className="h-1 w-6 bg-[#0b0d10]" />}
                                </div>
                              );
                            }
                            return (
                              <button key={t.date} onClick={() => setOpen(t)} title={relicFor(t.date).name} className="group flex h-full items-end justify-center transition-transform hover:-translate-y-0.5 active:translate-y-0">
                                <RelicSprite relic={relicFor(t.date)} size={52} />
                              </button>
                            );
                          })}
                        </div>
                        {/* the shelf ledge */}
                        <div className="h-[7px] border-2 border-[#07090c]" style={{ background: "#4a545c", boxShadow: "inset 0 2px 0 #8f9ca6, inset 0 -1px 0 #2a3036" }} />
                        <div className="mx-1 h-[3px] bg-black/60" />
                      </div>
                    );
                  })}
                  {list.length === 0 && (
                    <p className="-mt-[46px] mb-[30px] text-center font-mono text-[10.5px] italic text-[#6b7683]">
                      Empty. The {cls.name.toLowerCase()} hasn't come back up yet.
                    </p>
                  )}
                </div>
              </PixPanel>
            );
          })}
        </div>

        <button onClick={onBack} className="dd-pixbtn mt-5 w-full py-3.5 font-pixel text-[10.5px] tracking-widest text-bone">
          BACK TO THE MENU
        </button>
      </div>

      {open && <TrophyCard t={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function TrophyCard({ t, onClose }: { t: Trophy; onClose: () => void }) {
  const relic = relicFor(t.date);
  const cls = CLASSES[t.cls];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="dd-pop relative w-full max-w-xs" onClick={(e) => e.stopPropagation()}>
        <div className="absolute -top-2 right-4 z-10">
          <PixCloseBanner onClick={onClose} />
        </div>
        <PixPanel scale={3} className="px-1 py-0 text-center">
          <PixTitle color="#8f9aa6">
            <span className="text-[8px] tracking-[0.3em]">{prettyDate(t.date).toUpperCase()}</span>
          </PixTitle>
          <div className="mt-2 flex justify-center">
            <RelicSprite relic={relic} size={112} />
          </div>
          <p className="mt-2 font-display text-[16px] leading-tight" style={{ color: HI.gold, textShadow: "2px 2px 0 #07090c" }}>
            {relic.name}
          </p>
          <p className="mt-1 font-mono text-[10.5px] italic text-[#a9b4be]">{relic.line}</p>
          <p className="mt-2 font-mono text-[11px] text-[#c8ced4]">
            Carried up by the <b style={{ color: cls.accent }}>{cls.name}</b>.
          </p>
          <div className="mt-3 grid grid-cols-3 border-2 border-[#07090c] bg-[#0f1215]">
            {(
              [
                ["TURNS", t.turns, HI.bone],
                ["HEALTH", `${t.hp}/${t.maxHp}`, HI.blood],
                ["KILLS", t.kills, cls.accent],
              ] as const
            ).map(([k, v, c], i) => (
              <div key={k} className={`py-1.5 ${i ? "border-l-2 border-[#07090c]" : ""}`}>
                <PixTitle color="#8f9aa6">
                  <span className="text-[7px]">{k}</span>
                </PixTitle>
                <p className="font-display text-[16px] leading-tight" style={{ color: c, textShadow: "2px 2px 0 #07090c" }}>
                  {v}
                </p>
              </div>
            ))}
          </div>
          <div className="h-1" />
        </PixPanel>
      </div>
    </div>
  );
}
