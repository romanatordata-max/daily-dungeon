import { useEffect, useRef } from "react";
import { relicCanvas } from "../game/art/relicArt";
import type { Relic } from "../game/lore";

/** Today's relic, floating in its own little pool of gold light. */
export function RelicArt({ relic, size = 144 }: { relic: Relic; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const src = relicCanvas(relic);
    cv.width = 18;
    cv.height = 18;
    const c = cv.getContext("2d")!;
    c.clearRect(0, 0, 18, 18);
    c.drawImage(src, 0, 0);
  }, [relic]);

  return (
    <div className="relative mx-auto flex items-center justify-center" style={{ width: size * 1.6, height: size * 1.5 }}>
      <span className="dd-relic-glow absolute rounded-full blur-2xl" style={{ width: size * 1.1, height: size * 1.1, background: "radial-gradient(circle, rgba(255,201,77,0.38), rgba(255,180,87,0.08) 60%, transparent 72%)" }} />
      <span className="absolute bottom-[8%] h-3 rounded-[50%] bg-black/70 blur-sm dd-relic-shadow" style={{ width: size * 0.55 }} />
      <canvas ref={ref} className="dd-relic-float relative" style={{ width: size, height: size, imageRendering: "pixelated" }} aria-label={relic.name} />
      {[0, 1, 2].map((i) => (
        <span key={i} className="dd-relic-mote absolute h-1 w-1 bg-gold" style={{ left: `${28 + i * 22}%`, bottom: "22%", animationDelay: `${i * 1.3}s` }} />
      ))}
    </div>
  );
}

/** A still relic sprite (no glow or float), for shelves and lists. */
export function RelicSprite({ relic, size = 48, dim }: { relic: Relic; size?: number; dim?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    cv.width = 18;
    cv.height = 18;
    const c = cv.getContext("2d")!;
    c.clearRect(0, 0, 18, 18);
    c.drawImage(relicCanvas(relic), 0, 0);
  }, [relic]);
  return (
    <canvas
      ref={ref}
      aria-label={relic.name}
      style={{ width: size, height: size, imageRendering: "pixelated", filter: dim ? "grayscale(1) brightness(0.25)" : "drop-shadow(0 0 6px rgba(255,201,77,0.35))" }}
    />
  );
}
