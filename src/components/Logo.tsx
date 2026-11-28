// The Old Maw logo: a pixel lantern with a keyhole window (mark) beside a carved serif wordmark.
// Mark: direction 01 (keyhole reshaped round-headed). Wordmark: direction 02. Both hand-built inline SVG.

const MARK_BODY = `<rect x="7" y="0" width="2" height="1" fill="#7f8c96"/><rect x="6" y="0" width="1" height="2" fill="#4a545c"/><rect x="9" y="0" width="1" height="2" fill="#4a545c"/><rect x="5" y="2" width="5" height="1" fill="#7f8c96"/><rect x="10" y="2" width="1" height="1" fill="#4a545c"/><rect x="3" y="3" width="8" height="1" fill="#7f8c96"/><rect x="11" y="3" width="2" height="1" fill="#4a545c"/><rect x="4" y="4" width="8" height="9" fill="#4a545c"/><rect x="4" y="4" width="1" height="9" fill="#7f8c96"/><rect x="7" y="5" width="2" height="1" fill="#ffb457"/><rect x="6" y="6" width="4" height="3" fill="#ffb457"/><rect x="7" y="9" width="2" height="2" fill="#ffb457"/><rect x="6" y="11" width="4" height="2" fill="#ffb457"/><rect x="3" y="13" width="10" height="2" fill="#4a545c"/><rect x="3" y="13" width="2" height="1" fill="#7f8c96"/><rect x="6" y="13" width="4" height="1" fill="#ffb457"/><rect x="4" y="15" width="8" height="1" fill="#4a545c"/>`;
const MARK_FLAME = `<rect x="7" y="6" width="2" height="2" fill="#ffc94d"/><rect x="7" y="8" width="2" height="1" fill="#ffc94d"/>`;
const WORDMARK_ALL = `<g transform="translate(82,5) scale(1.45)" fill="#e8dcc4"><g transform="translate(-109,0)"><path d="M118.5 0 C124.2 0 128 3.8 128 9.6 C128 15.4 124.2 19.3 118.5 19.3 C112.8 19.3 109 15.4 109 9.6 C109 3.8 112.8 0 118.5 0 Z M118.5 2.8 C115.2 2.8 113.2 5.4 113.2 9.6 C113.2 13.8 115.2 16.4 118.5 16.4 C121.8 16.4 123.8 13.8 123.8 9.6 C123.8 5.4 121.8 2.8 118.5 2.8 Z"/></g><g transform="translate(-38,0)"><path d="M60 0 H69 V2 L66.5 2.5 V16.2 H73.5 L74.5 13.5 H76.5 V19 H60 V17 L62.5 16.5 V2.5 L60 2 Z"/></g><g transform="translate(41.5,0)"><path d="M0 0 H10 C15 0 18 3.5 18 9.5 C18 15.5 15 19 10 19 H0 V17 L2.5 16.5 V2.5 L0 2 Z M6 2.8 V16.2 H9.5 C12.5 16.2 14.2 13.8 14.2 9.5 C14.2 5.2 12.5 2.8 9.5 2.8 Z"/></g></g><rect x="82" y="34.5" width="22" height="1.5" fill="#ffb457"/><rect x="108" y="34.5" width="96.5" height="1.5" fill="#4a545c"/><g transform="translate(82,39.5) scale(1.45)" fill="#e8dcc4"><g transform="translate(0,0)"><path d="M0 0 H6.5 L14 13 L21.5 0 H28 V2 L25.5 2.5 V16.5 L28 17 V19 H19 V17 L21.5 16.5 V6 L15 17 H13 L6.5 6 V16.5 L9 17 V19 H0 V17 L2.5 16.5 V2.5 L0 2 Z"/></g><g transform="translate(9,0)"><path d="M29 0 H33 L40 17 L42 17.5 V19 H34 V17.5 L35.8 17 L34.2 13 H27.2 L25.6 17 L27.5 17.5 V19 H21 V17.5 L23 17 Z M30.7 4.2 L28.2 10.5 H33.2 Z"/></g><g transform="translate(53.5,0)"><path d="M0 0 H8 V2 L6 2.5 L9.8 13.5 L14 3 H17 L21.2 13.5 L25 2.5 L23 2 V0 H31 V2 L29 2.5 L23 19 H20 L15.5 7.5 L11 19 H8 L2 2.5 L0 2 Z"/></g></g>`;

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
    <svg viewBox="0 0 212 84" className={className} role="img" aria-label="Old Maw, daily dungeon">
      <defs>
        <radialGradient id="dd-logo-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffb457" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#ffb457" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="36" cy="38" r="34" fill="url(#dd-logo-glow)" className="dd-logo-glow" />
      <g transform="translate(4,4) scale(4)" shapeRendering="crispEdges">
        <g dangerouslySetInnerHTML={{ __html: MARK_BODY }} />
        <g className="dd-logo-flame" dangerouslySetInnerHTML={{ __html: MARK_FLAME }} />
      </g>
      <g dangerouslySetInnerHTML={{ __html: WORDMARK_ALL }} />
      <text x="82.5" y="80" textLength="121.5" lengthAdjust="spacing" fontSize="6.6" fill="#ffb457"
        style={{ fontFamily: "var(--font-mono, ui-monospace, monospace)", fontWeight: 600 }}>— DAILY DUNGEON —</text>
    </svg>
  );
}
