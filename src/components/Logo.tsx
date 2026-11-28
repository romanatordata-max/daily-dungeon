// The Old Maw logo: a pixel lantern with a keyhole window (mark) beside a carved pixel wordmark.
// Mark: direction 01 (keyhole reshaped round-headed). Wordmark: direction 02. Both hand-built inline SVG.

const MARK_BODY = `<rect x="7" y="0" width="2" height="1" fill="#7f8c96"/><rect x="6" y="0" width="1" height="2" fill="#4a545c"/><rect x="9" y="0" width="1" height="2" fill="#4a545c"/><rect x="5" y="2" width="5" height="1" fill="#7f8c96"/><rect x="10" y="2" width="1" height="1" fill="#4a545c"/><rect x="3" y="3" width="8" height="1" fill="#7f8c96"/><rect x="11" y="3" width="2" height="1" fill="#4a545c"/><rect x="4" y="4" width="8" height="9" fill="#4a545c"/><rect x="4" y="4" width="1" height="9" fill="#7f8c96"/><rect x="7" y="5" width="2" height="1" fill="#ffb457"/><rect x="6" y="6" width="4" height="3" fill="#ffb457"/><rect x="7" y="9" width="2" height="2" fill="#ffb457"/><rect x="6" y="11" width="4" height="2" fill="#ffb457"/><rect x="3" y="13" width="10" height="2" fill="#4a545c"/><rect x="3" y="13" width="2" height="1" fill="#7f8c96"/><rect x="6" y="13" width="4" height="1" fill="#ffb457"/><rect x="4" y="15" width="8" height="1" fill="#4a545c"/>`;
const MARK_FLAME = `<rect x="7" y="6" width="2" height="2" fill="#ffc94d"/><rect x="7" y="8" width="2" height="1" fill="#ffc94d"/>`;
// Pixel "stone" wordmark: hand-drawn 7x9 glyphs, carved highlight on top edges, shadow on bottom edges.
const GLYPHS: Record<string, string[]> = {
  O: [".#####.", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##", ".#####."],
  L: ["##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "#######"],
  D: ["#####..", "##..##.", "##...##", "##...##", "##...##", "##...##", "##...##", "##..##.", "#####.."],
  M: ["##...##", "###.###", "#######", "##.#.##", "##...##", "##...##", "##...##", "##...##", "##...##"],
  A: ["..###..", ".##.##.", "##...##", "##...##", "#######", "##...##", "##...##", "##...##", "##...##"],
  W: ["##...##", "##...##", "##...##", "##...##", "##...##", "##.#.##", "#######", "###.###", "##...##"],
};
const CELL = 3.5;
function pixWord(word: string, ox: number, oy: number): string {
  const on = new Set<string>();
  let x0 = 0;
  for (const ch of word) {
    GLYPHS[ch].forEach((row, y) => [...row].forEach((v, x) => v === "#" && on.add(`${x0 + x},${y}`)));
    x0 += 8;
  }
  const has = (x: number, y: number) => on.has(`${x},${y}`);
  const r = (x: number, y: number, f: string) => `<rect x="${ox + x * CELL}" y="${oy + y * CELL}" width="${CELL + 0.05}" height="${CELL + 0.05}" fill="${f}"/>`;
  let shadow = "", face = "";
  for (const k of on) {
    const [x, y] = k.split(",").map(Number);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 2; dy++) shadow += r(x + dx, y + dy, "#14100b");
    face += r(x, y, !has(x, y - 1) ? "#fff4dc" : !has(x, y + 1) ? "#9c8f78" : !has(x - 1, y) ? "#f2e6cc" : "#e0d2b4");
  }
  return shadow + face;
}
// OLD / rule / MAW, left-aligned at x=90. MAW is 23 cells wide (80.5), matching the lantern height.
const WORDMARK_ALL =
  pixWord("OLD", 90, 20) +
  `<rect x="90" y="56" width="18" height="2" fill="#ffb457"/><rect x="111" y="56" width="59.5" height="2" fill="#4a545c"/>` +
  pixWord("MAW", 90, 64);

/** The favicon / app-icon mark as a standalone SVG string. */
export const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${MARK_BODY}${MARK_FLAME}</svg>`;

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" className={className} aria-hidden>
      <g dangerouslySetInnerHTML={{ __html: MARK_BODY }} />
      <g className="dd-logo-flame" dangerouslySetInnerHTML={{ __html: MARK_FLAME }} />
    </svg>
  );
}

/** Full lockup: lantern on the left, OLD / MAW on the right, DAILY DUNGEON beneath. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 178 112" className={className} role="img" aria-label="Old Maw, daily dungeon">
      <defs>
        <radialGradient id="dd-logo-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffb457" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#ffb457" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="58" r="44" fill="url(#dd-logo-glow)" className="dd-logo-glow" />
      <g transform="translate(0,18) scale(5)" shapeRendering="crispEdges">
        <g dangerouslySetInnerHTML={{ __html: MARK_BODY }} />
        <g className="dd-logo-flame" dangerouslySetInnerHTML={{ __html: MARK_FLAME }} />
      </g>
      <g dangerouslySetInnerHTML={{ __html: WORDMARK_ALL }} />
      <text x="90.5" y="108" textLength="80" lengthAdjust="spacing" fontSize="5.6" fill="#ffb457"
        style={{ fontFamily: "var(--font-mono, ui-monospace, monospace)", fontWeight: 600 }}>— DAILY DUNGEON —</text>
    </svg>
  );
}
