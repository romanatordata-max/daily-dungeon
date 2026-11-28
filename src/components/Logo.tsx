// The Daily Dungeon logo: a pixel lantern with a keyhole window (mark) beside a carved serif wordmark.
// Mark: direction 01 (keyhole reshaped round-headed). Wordmark: direction 02. Both hand-built inline SVG.

const MARK_BODY = `<rect x="7" y="0" width="2" height="1" fill="#7f8c96"/><rect x="6" y="0" width="1" height="2" fill="#4a545c"/><rect x="9" y="0" width="1" height="2" fill="#4a545c"/><rect x="5" y="2" width="5" height="1" fill="#7f8c96"/><rect x="10" y="2" width="1" height="1" fill="#4a545c"/><rect x="3" y="3" width="8" height="1" fill="#7f8c96"/><rect x="11" y="3" width="2" height="1" fill="#4a545c"/><rect x="4" y="4" width="8" height="9" fill="#4a545c"/><rect x="4" y="4" width="1" height="9" fill="#7f8c96"/><rect x="7" y="5" width="2" height="1" fill="#ffb457"/><rect x="6" y="6" width="4" height="3" fill="#ffb457"/><rect x="7" y="9" width="2" height="2" fill="#ffb457"/><rect x="6" y="11" width="4" height="2" fill="#ffb457"/><rect x="3" y="13" width="10" height="2" fill="#4a545c"/><rect x="3" y="13" width="2" height="1" fill="#7f8c96"/><rect x="6" y="13" width="4" height="1" fill="#ffb457"/><rect x="4" y="15" width="8" height="1" fill="#4a545c"/>`;
const MARK_FLAME = `<rect x="7" y="6" width="2" height="2" fill="#ffc94d"/><rect x="7" y="8" width="2" height="1" fill="#ffc94d"/>`;
const WORDMARK_ALL = `<g transform="translate(82,11)" fill="#e8dcc4"><path d="M0 0 H10 C15 0 18 3.5 18 9.5 C18 15.5 15 19 10 19 H0 V17 L2.5 16.5 V2.5 L0 2 Z M6 2.8 V16.2 H9.5 C12.5 16.2 14.2 13.8 14.2 9.5 C14.2 5.2 12.5 2.8 9.5 2.8 Z"/><path d="M29 0 H33 L40 17 L42 17.5 V19 H34 V17.5 L35.8 17 L34.2 13 H27.2 L25.6 17 L27.5 17.5 V19 H21 V17.5 L23 17 Z M30.7 4.2 L28.2 10.5 H33.2 Z"/><path d="M46 0 H55 V2 L52.5 2.5 V16.5 L55 17 V19 H46 V17 L48.5 16.5 V2.5 L46 2 Z"/><path d="M60 0 H69 V2 L66.5 2.5 V16.2 H73.5 L74.5 13.5 H76.5 V19 H60 V17 L62.5 16.5 V2.5 L60 2 Z"/><path d="M80 0 H89 V2 L87 2.5 L90.8 8.8 L94.6 2.5 L92.6 2 V0 H100.5 V2 L98.5 2.5 L92.8 11.2 V16.5 L95.3 17 V19 H86.3 V17 L88.8 16.5 V11.2 L82.5 2.5 L80 2 Z"/></g><rect x="82" y="34.5" width="22" height="1.5" fill="#ffb457"/><rect x="108" y="34.5" width="122" height="1.5" fill="#4a545c"/><g transform="translate(82,41)" fill="#e8dcc4"><path d="M0 0 H10 C15 0 18 3.5 18 9.5 C18 15.5 15 19 10 19 H0 V17 L2.5 16.5 V2.5 L0 2 Z M6 2.8 V16.2 H9.5 C12.5 16.2 14.2 13.8 14.2 9.5 C14.2 5.2 12.5 2.8 9.5 2.8 Z"/><path d="M21 0 H29.5 V2 L27.2 2.5 V12 C27.2 14.8 28.6 16.3 31 16.3 C33.4 16.3 34.8 14.8 34.8 12 V2.5 L32.5 2 V0 H40 V2 L38 2.5 V12.2 C38 16.6 35.2 19.3 30.8 19.3 C26.2 19.3 23.5 16.6 23.5 12.2 V2.5 L21 2 Z"/><path d="M44 0 H50.5 L58.5 12.6 V2.5 L56.2 2 V0 H63.5 V2 L61.5 2.5 V19 H58 L49.5 5.6 V16.5 L51.8 17 V19 H44 V17 L46.5 16.5 V2.5 L44 2 Z"/><path d="M77.5 0 C80.2 0 82.4 0.6 84 1.6 V6 H81.8 L80.8 3.6 C79.8 3 78.7 2.7 77.3 2.7 C73.6 2.7 71.5 5.3 71.5 9.5 C71.5 13.8 73.8 16.4 77.4 16.4 C78.9 16.4 80 16.1 80.7 15.6 V11.5 H78 V9.2 H86 V11 L84.2 11.4 V17.5 C82.3 18.7 79.8 19.3 77 19.3 C71.2 19.3 67.5 15.5 67.5 9.6 C67.5 3.7 71.4 0 77.5 0 Z"/><path d="M90 0 H105.5 V5 H103.5 L102.6 2.7 H96 V8.2 H102 V10.8 H96 V16.3 H103 L104 13.8 H106 V19 H90 V17 L92.5 16.5 V2.5 L90 2 Z"/><path d="M118.5 0 C124.2 0 128 3.8 128 9.6 C128 15.4 124.2 19.3 118.5 19.3 C112.8 19.3 109 15.4 109 9.6 C109 3.8 112.8 0 118.5 0 Z M118.5 2.8 C115.2 2.8 113.2 5.4 113.2 9.6 C113.2 13.8 115.2 16.4 118.5 16.4 C121.8 16.4 123.8 13.8 123.8 9.6 C123.8 5.4 121.8 2.8 118.5 2.8 Z"/><path d="M132 0 H138.5 L146.5 12.6 V2.5 L144.2 2 V0 H151.5 V2 L149.5 2.5 V19 H146 L137.5 5.6 V16.5 L139.8 17 V19 H132 V17 L134.5 16.5 V2.5 L132 2 Z"/></g>`;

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

/** Full lockup: lantern on the left, DAILY / DUNGEON on the right. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 72" className={className} role="img" aria-label="Daily Dungeon">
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
    </svg>
  );
}
