import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

const base = (p: P) => ({
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  ...p,
});

export const IconSword = (p: P) => (
  <svg {...base(p)}>
    <path d="M14.5 3.5 20.5 3.5 20.5 9.5 10 20 4 14z" />
    <path d="M6.5 17.5 3 21" />
    <path d="M13 11 20.5 3.5" />
  </svg>
);

export const IconShield = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 2.5 20 6v6c0 5-3.6 8.6-8 9.5C7.6 20.6 4 17 4 12V6z" />
    <path d="M12 7v9" />
  </svg>
);

export const IconDagger = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 2 15 9v7l-3 6-3-6V9z" />
    <path d="M7 16h10" />
  </svg>
);

export const IconStaff = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 21 17 6" />
    <circle cx="18" cy="4.5" r="2.6" />
    <path d="M18 1v1.4M18 6.6V8M21.5 4.5h-1.4M15.9 4.5h-1.4" />
  </svg>
);

export const IconWhip = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 20c5 0 4-8 9-8s4 6 9 6" />
    <path d="M3 20v-3" />
  </svg>
);

export const IconHeart = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 20.5S3.5 15 3.5 9.2A4.7 4.7 0 0 1 12 6.5a4.7 4.7 0 0 1 8.5 2.7C20.5 15 12 20.5 12 20.5z" />
  </svg>
);

export const IconLantern = (p: P) => (
  <svg {...base(p)}>
    <path d="M9 2h6" />
    <path d="M12 2v2" />
    <path d="M7 7h10l1 12H6z" />
    <path d="M12 10v6" />
    <path d="M6 7h12" />
  </svg>
);

export const IconMap = (p: P) => (
  <svg {...base(p)}>
    <path d="M9 3 3 5.5v15L9 18l6 3 6-2.5v-15L15 6z" />
    <path d="M9 3v15M15 6v15" />
  </svg>
);

export const IconSound = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z" />
    <path d="M16 9a4 4 0 0 1 0 6" />
    <path d="M18.7 6.4a8 8 0 0 1 0 11.2" />
  </svg>
);

export const IconMute = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z" />
    <path d="m16.5 9.5 5 5M21.5 9.5l-5 5" />
  </svg>
);

export const IconFlame = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 2.5s5.5 4.6 5.5 9.5A5.5 5.5 0 0 1 12 21.5 5.5 5.5 0 0 1 6.5 12C6.5 8.5 9 6 12 2.5z" />
    <path d="M12 21.5a2.6 2.6 0 0 1-2.6-2.6c0-1.9 2.6-4 2.6-4s2.6 2.1 2.6 4A2.6 2.6 0 0 1 12 21.5z" />
  </svg>
);

export const IconSkull = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 2.5c-4.7 0-8 3.2-8 7.6 0 2.8 1.3 4.4 2.6 5.4.6.5.9 1 .9 1.8v1.4c0 1 .8 1.8 1.8 1.8h5.4c1 0 1.8-.8 1.8-1.8v-1.4c0-.8.3-1.3.9-1.8 1.3-1 2.6-2.6 2.6-5.4 0-4.4-3.3-7.6-8-7.6z" />
    <circle cx="9" cy="11" r="1.6" />
    <circle cx="15" cy="11" r="1.6" />
  </svg>
);

export const IconStairs = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 20h4v-4h4v-4h4V8h5" />
    <path d="M3 20V4" />
  </svg>
);

export const IconRelic = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 2.5 18 8l-6 5.5L6 8z" />
    <path d="M6 8h12" />
    <path d="M9 16h6l1 5H8z" />
    <path d="M12 13.5V16" />
  </svg>
);

export const IconChest = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 10a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9H3z" />
    <path d="M3 12.5h18" />
    <path d="M10.5 12.5h3v3h-3z" />
  </svg>
);

export const IconHourglass = (p: P) => (
  <svg {...base(p)}>
    <path d="M6 2.5h12M6 21.5h12" />
    <path d="M7 2.5c0 5 5 6.2 5 9.5s-5 4.5-5 9.5" />
    <path d="M17 2.5c0 5-5 6.2-5 9.5s5 4.5 5 9.5" />
  </svg>
);

export const IconEye = (p: P) => (
  <svg {...base(p)}>
    <path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6z" />
    <circle cx="12" cy="12" r="2.6" />
  </svg>
);

export const IconArrow = ({ dir = 0, ...p }: P & { dir?: number }) => (
  <svg {...base(p)} style={{ transform: `rotate(${dir}deg)`, ...(p.style || {}) }}>
    <path d="M12 19V5" />
    <path d="m5.5 11.5 6.5-6.5 6.5 6.5" />
  </svg>
);

export const IconTurn = ({ flip = false, ...p }: P & { flip?: boolean }) => (
  <svg {...base(p)} style={{ transform: flip ? "scaleX(-1)" : undefined, ...(p.style || {}) }}>
    <path d="M4 12a8 8 0 1 1 3 6.2" />
    <path d="M3 7v5h5" />
  </svg>
);

export const IconTrophy = (p: P) => (
  <svg {...base(p)}>
    <path d="M7 3.5h10v5a5 5 0 0 1-10 0z" />
    <path d="M7 5H4.5v1.5A3.5 3.5 0 0 0 8 10M17 5h2.5v1.5A3.5 3.5 0 0 1 16 10" />
    <path d="M12 13.5V17M8.5 20.5h7l-.7-3.5H9.2z" />
  </svg>
);

export const IconWait = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export const IconExit = (p: P) => (
  <svg {...base(p)}>
    <path d="M14 3.5H6.5A1.5 1.5 0 0 0 5 5v14a1.5 1.5 0 0 0 1.5 1.5H14" />
    <path d="M17 8.5 21 12l-4 3.5M21 12h-9" />
  </svg>
);
export const IconLock = (p: P) => (
  <svg {...base(p)}>
    <path d="M6.5 11h11v9h-11z" />
    <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
  </svg>
);
