import { useEffect, useRef } from "react";

/** Slow drifting embers + a breathing lantern wash. Used behind the menus. */
export function EmberField({ accent = "#ffb457", density = 46 }: { accent?: string; density?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const parts = Array.from({ length: density }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.4 + Math.random() * 1.8,
      v: 0.008 + Math.random() * 0.03,
      d: Math.random() * 6.28,
      a: 0.15 + Math.random() * 0.55,
    }));

    const resize = () => {
      const r = cv.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      const time = t / 1000;

      const g = ctx.createRadialGradient(w * 0.5, h * 0.62, 0, w * 0.5, h * 0.62, Math.max(w, h) * 0.72);
      const pulse = 0.06 + Math.sin(time * 0.9) * 0.018;
      g.addColorStop(0, `rgba(255,150,60,${pulse.toFixed(3)})`);
      g.addColorStop(0.45, "rgba(120,60,25,0.03)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        p.y -= p.v * dt * 12;
        p.d += dt * 0.7;
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
        const px = (p.x + Math.sin(p.d) * 0.012) * w;
        const py = p.y * h;
        const flick = 0.65 + Math.sin(time * 4 + p.d * 3) * 0.35;
        ctx.fillStyle = accent;
        ctx.globalAlpha = p.a * flick * 0.55;
        const s = p.s * (1 + Math.sin(time * 2 + p.d) * 0.2);
        ctx.fillRect(px, py, s, s);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [accent, density]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />;
}

/** Small isometric voxel relic used on trophy cards. */
export function RelicGlyph({ size = 56, accent = "#ffc94d" }: { size?: number; accent?: string }) {
  const shades = [accent, "#e0a02c", "#a86f18"];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="rg-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.5" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="50" rx="20" ry="7" fill="url(#rg-glow)" />
      {/* plinth */}
      <polygon points="32,42 50,50 32,58 14,50" fill="#39424c" />
      <polygon points="14,50 32,58 32,62 14,54" fill="#22282f" />
      <polygon points="50,50 32,58 32,62 50,54" fill="#2b323a" />
      {/* relic body */}
      <polygon points="32,10 46,22 32,34 18,22" fill={shades[0]} />
      <polygon points="18,22 32,34 32,42 18,30" fill={shades[2]} />
      <polygon points="46,22 32,34 32,42 46,30" fill={shades[1]} />
      <polygon points="32,4 40,12 32,20 24,12" fill="#fff0c4" opacity="0.9" />
    </svg>
  );
}