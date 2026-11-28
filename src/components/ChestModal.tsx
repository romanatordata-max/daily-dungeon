import { ITEMS } from "../game/content";
import { closeChest, dropItem, takeFromChest, type GameState } from "../game/engine";
import type { ItemId } from "../game/types";
import { ITEM_ICONS, PixCloseBanner, PixIcon, PixPanel, PixSlot, PixTitle } from "./pix";

export function ChestModal({ s, onChange }: { s: GameState; onChange: () => void }) {
  const chest = s.openChest;
  if (!chest) return null;
  const full = s.items.every((i) => i !== null);
  const blocked = (id: ItemId) => full && !ITEMS[id].instant;
  const close = () => {
    closeChest(s);
    onChange();
  };

  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center bg-black/70 p-3 pb-6 backdrop-blur-[2px] sm:items-center">
      <div className="dd-pop relative w-full max-w-md">
        <div className="absolute -top-1 right-3 z-10">
          <PixCloseBanner onClick={close} title="Leave the lid down (Esc)" />
        </div>
        <PixPanel className="px-2 pb-1 pt-1">
          <div className="pr-10 text-center">
            <PixTitle color="#ffd98a">
              <span className="text-[15px]">A BANDED CHEST</span>
            </PixTitle>
            <p className="mt-1 font-mono text-[10.5px] text-[#a9b4be]">Three things inside. Take one. It costs a turn.</p>
          </div>

          {chest.trap && chest.trapKnown && (
            <div className="mt-2.5 border-2 border-[#07090c] bg-[#3a1210] px-2.5 py-2" style={{ boxShadow: "inset 0 0 0 1px #b8281f" }}>
              <PixTitle color="#ff8b7d">
                <span className="text-[10px]">TRAPPED</span>
              </PixTitle>
              <p className="mt-1 font-mono text-[10.5px] leading-snug text-[#f0d8cc]">
                {chest.trap === "needle"
                  ? "A needle waits in the lock. Taking anything costs 3 health."
                  : chest.trap === "rockfall"
                    ? "The lid is wired to loose stone. Taking anything costs 2 health."
                    : "Something is nesting inside. Taking anything lets two rats out."}
              </p>
            </div>
          )}

          <div className="mt-3 space-y-2">
            {chest.choices.map((id: ItemId) => {
              const it = ITEMS[id];
              const no = blocked(id);
              return (
                <button
                  key={id}
                  disabled={no}
                  onClick={() => {
                    takeFromChest(s, id);
                    onChange();
                  }}
                  className="flex w-full items-center gap-3 border-2 border-[#07090c] bg-[#1c2026] p-1.5 text-left transition-[filter,transform] hover:brightness-125 active:translate-y-px disabled:opacity-45"
                  style={{ boxShadow: "inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10" }}
                >
                  <PixSlot size={54} ring={it.accent}>
                    <PixIcon rows={ITEM_ICONS[id]} size={32} />
                  </PixSlot>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="font-display text-[16px] leading-tight" style={{ color: it.accent, textShadow: "1px 1px 0 #120a07" }}>
                        {it.name}
                      </span>
                      <span
                        className="border border-[#120a07] px-1 py-px font-pixel text-[7px] tracking-widest"
                        style={{ background: it.instant ? "#e0a93a" : "#0b0d10", color: it.instant ? "#120a07" : "#a9b4be" }}
                      >
                        {it.instant ? "INSTANT" : "PACK"}
                      </span>
                    </span>
                    <span className="mt-0.5 block font-mono text-[10.5px] leading-snug text-[#d8dde2]/80">{it.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {full && chest.choices.some((id) => !ITEMS[id].instant) && (
            <div className="mt-3">
              <p className="mb-1.5 text-center font-pixel text-[8px] tracking-widest text-[#ff8b7d]">PACK FULL · TAP ONE TO DROP IT</p>
              <div className="flex flex-wrap justify-center gap-1">
                {s.items.map((it, i) =>
                  it ? (
                    <button
                      key={it.uid}
                      title={`Drop ${ITEMS[it.id].name}`}
                      onClick={() => {
                        dropItem(s, i);
                        onChange();
                      }}
                      className="relative active:translate-y-px"
                    >
                      <PixSlot size={40}>
                        <PixIcon rows={ITEM_ICONS[it.id]} size={22} />
                      </PixSlot>
                      <span className="absolute -right-0.5 -top-0.5 font-pixel text-[9px] text-[#ff6a5c]" style={{ textShadow: "1px 1px 0 #120a07" }}>
                        ✕
                      </span>
                    </button>
                  ) : null
                )}
              </div>
            </div>
          )}
          <div className="h-1" />
        </PixPanel>
      </div>
    </div>
  );
}
