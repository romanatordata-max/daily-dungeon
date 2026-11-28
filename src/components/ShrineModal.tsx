import { closeShrine, takeBargain, type GameState } from "../game/engine";
import { BARGAINS } from "../game/weekly";
import { PixCloseBanner, PixPanel, PixTitle } from "./pix";

/** A shrine to Old Maw: two bargains, each a gift with a price. Take one, or walk away. */
export function ShrineModal({ s, onChange }: { s: GameState; onChange: () => void }) {
  if (!s.openShrine || !s.shrine) return null;
  const close = () => {
    closeShrine(s);
    onChange();
  };
  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center bg-black/70 p-3 pb-6 backdrop-blur-[2px] sm:items-center">
      <div className="dd-pop relative w-full max-w-md">
        <div className="absolute -top-1 right-3 z-10">
          <PixCloseBanner onClick={close} title="Walk away (Esc)" />
        </div>
        <PixPanel className="px-2 pb-2 pt-1">
          <div className="pr-10 text-center">
            <PixTitle color="#ff8b7d">
              <span className="text-[15px]">A SHRINE TO OLD MAW</span>
            </PixTitle>
            <p className="mt-1 font-mono text-[10.5px] text-[#a9b4be]">It gives. It takes. One bargain, then it sleeps.</p>
          </div>
          <div className="mt-3 space-y-2">
            {s.shrine.offers.map((id) => {
              const b = BARGAINS[id];
              return (
                <button
                  key={id}
                  onClick={() => {
                    takeBargain(s, id);
                    onChange();
                  }}
                  className="block w-full border-2 border-[#07090c] bg-[#1c2026] px-3 py-2 text-left transition-[filter,transform] hover:brightness-125 active:translate-y-px"
                  style={{ boxShadow: "inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10" }}
                >
                  <span className="font-display text-[16px] leading-tight text-[#efe3c8]" style={{ textShadow: "1px 1px 0 #120a07" }}>
                    {b.name}
                  </span>
                  <span className="mt-1.5 flex items-start gap-2 font-mono text-[11px] leading-snug">
                    <span className="mt-px shrink-0 border border-[#120a07] bg-[#2e4a26] px-1 font-pixel text-[7px] tracking-widest text-[#a7e08c]">GAIN</span>
                    <span className="text-[#d8dde2]">{b.gain}</span>
                  </span>
                  <span className="mt-1 flex items-start gap-2 font-mono text-[11px] leading-snug">
                    <span className="mt-px shrink-0 border border-[#120a07] bg-[#4a1a16] px-1 font-pixel text-[7px] tracking-widest text-[#ff8b7d]">COST</span>
                    <span className="text-[#d8dde2]">{b.cost}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <button onClick={close} className="dd-pixbtn mt-3 w-full px-4 py-2.5 font-pixel text-[10px] tracking-widest text-stonelit">
            WALK AWAY
          </button>
        </PixPanel>
      </div>
    </div>
  );
}
