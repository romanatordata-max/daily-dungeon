import { relicOf, type GameMode } from "../game/engine";
import { useState } from "react";
import { CLASSES } from "../game/content";
import { isOnboarded, setOnboarded, setTurnMode } from "../game/prefs";
import { HowToPlay, TurnChoice } from "./Title";
import type { ClassId } from "../game/types";
import { EmberField } from "./Atmosphere";
import { ABILITY_ICONS, HI, PixIcon, PixPanel, PixSlot, PixTitle, WEAPON_ICONS, emph, rich, skinPal, BackBtn } from "./pix";
import { equippedSkin } from "../game/proficiency";

/** Why each hero goes down today. One is picked per day, so the same date always reads the same. */
const WHY: Record<ClassId, string[]> = {
  warrior: [
    "The town pays its debts in *iron*, and yours came due. Walk in first, walk out last, and bring back what ~the Maw~ is hiding.",
    "Your captain went down ten years ago and never came up. You've *her shield*. Today you go and look.",
    "The lord wants a ^relic^ on his mantel before the feast. He's paying in land. You're paying in *nerve*.",
    "Someone has to hold the door. You've always been *the door*.",
    "You lost a bet in the tavern. A *very* stupid bet. ~Old Maw~ doesn't care how you got here.",
  ],
  rogue: [
    "A buyer in the low market wants today's ^relic^ and won't ask how you got it. You've opened *worse locks* than a labyrinth.",
    "Every vault in the city has been robbed except one. It's *under the hill*, and it breathes.",
    "You owe the wrong people the right amount. One ^relic^ squares it. *Quietly*, now.",
    "The guild says no one has ever stolen from ~the Maw~ twice. You intend to be *the first*.",
    "It's not stealing if the owner is a *hole in the ground*. That's your story, anyway.",
  ],
  wizard: [
    "Your order has studied ~the Maw's~ hearts for a hundred years and *never held one*. The ink is ready. Go and fetch the page.",
    "The stars said *today*. The stars are usually wrong. You go anyway.",
    "Your master went down with a book and came back with *blank pages*. You want to know what ate the words.",
    "A ^relic^ from the deep hums at a pitch only *your tower* can hear. It's keeping everyone awake.",
    "Fire answers you. You'd like to know if ~the dark~ does too.",
  ],
  explorer: [
    "Every map of ~the Maw~ is wrong by morning. You've drawn ninety-nine of them. Today's will make *a hundred*.",
    "The Cartographers' Society pays double for a corridor no one has walked. ~The Maw~ grows *new ones every night*.",
    "Your grandfather's journal ends mid-sentence on page *forty-one*. You've brought a pencil.",
    "Someone has to prove the halls really move. You've brought *chalk* and a stubborn streak.",
    "There's a ^relic^ at the bottom and a *blank space* on your map. Only one of those bothers you.",
  ],
  gravedigger: [
    "Forty years of filling holes in the churchyard. ~Old Maw~ is the first one that *dug itself*.",
    "Everything that goes down there comes back up wrong. You'd like to put it *back where it belongs*.",
    "The parish is out of room. ~The Maw~ isn't. You've come to ask it *a professional question*.",
    "Someone has to bury what the others leave behind. *You've brought the spade*.",
    "You've heard the bones down there won't stay still. *They will for you*.",
  ],
};

function whyFor(cls: ClassId, dateKey: string): string {
  let h = 2166136261;
  for (const ch of `why::${cls}::${dateKey}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const list = WHY[cls];
  return list[(h >>> 0) % list.length];
}

const PASSIVE_ICON = ["", "....kkkk", "...kBBBBk", "..kBBkkBBk", "..kBk..kBk", "..kBBkkBBk", "...kBBBBk", "....kBBk", "....kBBk", "...kBBBBk", "....kkkk"];

/** Who you are today, what you can do, and why you're going down. */
export function Hero({ cls, dateKey, mode = "daily", onEnter, onBack, leaving }: { cls: ClassId; dateKey: string; mode?: GameMode; onEnter: () => void; onBack: () => void; leaving: boolean }) {
  const def = CLASSES[cls];
  const relic = relicOf({ dateKey, mode });
  // First run only: How to Play, then the turning choice, then down you go.
  const [card, setCard] = useState<null | "how" | "turns">(null);
  const enter = () => (isOnboarded() ? onEnter() : setCard("how"));
  const [passiveName, passiveRest] = def.passive.split(" — ");
  const passiveBody = (passiveRest ?? def.passive).replace(/^./, (c) => c.toUpperCase());

  const skin = equippedSkin(cls);
  const row = (icon: string[], label: string, name: string, body: string) => (
    <div className="flex items-start gap-2.5 border-2 border-[#07090c] bg-[#1c2026] p-1.5" style={{ boxShadow: "inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10" }}>
      <PixSlot size={44} ring={def.accent}>
        <PixIcon rows={icon} size={26} pal={icon === WEAPON_ICONS[cls] ? skinPal(cls, skin) : undefined} />
      </PixSlot>
      <div className="min-w-0 pt-0.5">
        <p className="leading-none">
          <PixTitle color={def.accent}>
            <span className="text-[9px]">{label}</span>
          </PixTitle>
          <span className="ml-2 font-display text-[16px] text-bone">{name}</span>
        </p>
        <p className="mt-1 font-mono text-[11px] leading-snug text-[#c8ced4]">{emph(body, def.accent)}</p>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden bg-void dd-grain" style={{ ["--accent" as string]: def.accent }}>
      <EmberField accent={def.accent} density={26} />
      <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(ellipse 80% 34% at 50% 12%, ${def.accent}26, transparent 70%)` }} />
      <div className="pointer-events-none absolute inset-0 dd-scan opacity-35" />

      <div className="relative mx-auto flex w-full max-w-sm flex-1 flex-col px-4 pb-6 pt-6">
        <BackBtn onClick={onBack} disabled={leaving} />

        {/* who */}
        <div className="dd-rise mt-2 text-center">
          <PixTitle color="#8f9aa6">
            <span className="text-[9px] tracking-[0.3em]">{mode === "gauntlet" ? "THE GAUNTLET · YOU ARE THE" : mode === "endless" ? "INTO THE DEEP GOES THE" : "TODAY YOU ARE THE"}</span>
          </PixTitle>
          <div className="mx-auto mt-3 flex justify-center" style={{ filter: `drop-shadow(0 0 22px ${def.accent}66)` }}>
            <PixSlot size={84} ring={def.accent}>
              <PixIcon rows={WEAPON_ICONS[cls]} size={50} pal={skinPal(cls, skin)} />
            </PixSlot>
          </div>
          <h2 className="mt-2 font-display text-[40px] leading-none" style={{ color: def.accent, textShadow: "3px 3px 0 #07090c" }}>
            {def.name}
          </h2>
          <p className="mt-1.5 font-mono text-[11px] text-[#a9b4be]">
            <b style={{ color: def.accent }}>{def.title}.</b> {def.blurb}
          </p>
        </div>

        {/* stats */}
        <PixPanel scale={2} className="dd-rise mt-4" style={{ animationDelay: "70ms" }}>
          <div className="grid grid-cols-3 py-2 text-center">
            {(
              [
                ["HEALTH", def.hp, HI.blood],
                ["DAMAGE", def.dmg, def.accent],
                ["REACH", def.reach, def.accent],
              ] as const
            ).map(([k, v, c], i) => (
              <div key={k} className={`flex flex-col items-center justify-center gap-2.5 text-[8px] leading-none ${i ? "border-l-2 border-[#0b0d10]" : ""}`}>
                <PixTitle color="#8f9aa6">
                  <span className="text-[8px]">{k}</span>
                </PixTitle>
                <p className="font-display text-[24px] leading-none" style={{ color: c, textShadow: "2px 2px 0 #07090c" }}>
                  {v}
                </p>
              </div>
            ))}
          </div>
        </PixPanel>

        {/* kit */}
        <div className="dd-rise mt-2.5 space-y-1.5" style={{ animationDelay: "130ms" }}>
          {row(WEAPON_ICONS[cls], "WEAPON", skin.name, `Strikes ${def.reach} tile${def.reach > 1 ? "s" : ""} ahead for ${def.dmg} damage.`)}
          {row(
            ABILITY_ICONS[cls],
            "ABILITY",
            def.ability,
            mode === "endless" ? (cls === "explorer" ? def.abilityDesc.replace(/\d uses a run/, "1 use per floor") : def.abilityDesc.replace(/(\d) uses a run/, "$1 uses per floor")) : def.abilityDesc
          )}
          {row(PASSIVE_ICON, "PASSIVE", passiveName, passiveBody)}
        </div>

        {/* lore */}
        <div className="dd-rise mt-4" style={{ animationDelay: "190ms" }}>
          <div className="space-y-2 px-1 font-lore text-[14.5px] italic leading-relaxed text-[#c8ced4]">
            <p className="text-bone">{rich(whyFor(cls, dateKey), def.accent)}</p>
            {mode === "endless" ? (
              <p className="font-mono text-[11px] not-italic text-[#a9b4be]">{rich("Every floor guards a ^relic^. Every floor goes deeper. Nobody has found the bottom.")}</p>
            ) : (
              <p className="font-mono text-[11px] not-italic text-[#a9b4be]">
                {mode === "gauntlet" ? "The Gauntlet guards" : "Today it guards"} <b style={{ color: HI.gold, textShadow: "1px 1px 0 #07090c" }}>{relic.name}</b>.
              </p>
            )}
          </div>
        </div>

        <div className="min-h-5 flex-1" />
        <button
          onClick={enter}
          disabled={leaving}
          className="dd-descend dd-rise relative overflow-hidden py-3.5"
          style={{ ["--c" as string]: def.accent, animationDelay: "250ms" }}
        >
          <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 dd-sweep" style={{ background: `linear-gradient(90deg, transparent, ${def.accent}2e, transparent)` }} />
          <span className="relative font-pixel text-[17px] tracking-[0.16em]" style={{ color: def.accent, textShadow: "2px 2px 0 #07090c" }}>
            {mode === "gauntlet" ? "ENTER THE GAUNTLET" : "ENTER THE OLD MAW"}
          </span>
        </button>
      </div>

      {card && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/80 p-3 backdrop-blur-[2px] sm:items-center">
          <PixPanel scale={3} className="dd-pop max-h-[86vh] w-full max-w-sm overflow-y-auto px-2 py-1 dd-scroll">
            {card === "how" ? (
              <>
                <HowToPlay />
                <button onClick={() => setCard("turns")} className="dd-pixbtn mt-5 w-full py-3 font-pixel text-[10px] tracking-widest text-bone">
                  NEXT ▸
                </button>
              </>
            ) : (
              <TurnChoice
                onPick={(m) => {
                  setTurnMode(m);
                  setOnboarded();
                  setCard(null);
                  onEnter();
                }}
              />
            )}
          </PixPanel>
        </div>
      )}
    </div>
  );
}
