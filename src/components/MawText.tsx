import type { CSSProperties } from "react";

/**
 * Old Maw's words, letter by letter.
 * caption: each letter rises out of a blur in turn, holds, then drifts up and dissolves in the same order.
 * log:     letters fade in one after another, then stay.
 * Letters are grouped per word so lines only break between words.
 */
export function MawText({ text, mode = "caption" }: { text: string; mode?: "caption" | "log" }) {
  const step = mode === "caption" ? 0.045 : 0.022; // seconds between letters
  let n = 0;
  const words = text.split(" ");
  return (
    <span aria-label={text}>
      {words.map((w, wi) => (
        <span key={wi} aria-hidden className="inline-block whitespace-nowrap">
          {[...w].map((ch, ci) => {
            const i = n++;
            // small, stable unevenness per letter so it doesn't feel mechanical
            const jx = (((i * 37) % 7) - 3) * 0.6;
            const jy = (((i * 53) % 5) - 2) * 0.8;
            const style = {
              animationDelay: `${(i * step).toFixed(3)}s`,
              "--jx": `${jx}px`,
              "--jy": `${jy}px`,
            } as CSSProperties;
            return (
              <span key={ci} className={mode === "caption" ? "dd-maw-letter" : "dd-maw-letter-log"} style={style}>
                {ch}
              </span>
            );
          })}
          {wi < words.length - 1 ? <span className="inline-block w-[0.3em]" /> : null}
        </span>
      ))}
    </span>
  );
}
