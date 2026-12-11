import { useEffect, useRef } from "react";

/**
 * Missions: hundreds of agents sweep a field; when one finds the signal, the
 * others converge on it and the find is sealed. Then a new search begins.
 */
export function Swarm() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let w = 0;
    let h = 0;
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const N = 220;
    const agents = Array.from({ length: N }, () => ({
      x: Math.random(),
      y: Math.random(),
      a: Math.random() * Math.PI * 2,
    }));
    let target = { x: 0.2 + Math.random() * 0.6, y: 0.2 + Math.random() * 0.6 };
    let found = -1;
    let foundAt = 0;
    let t0 = performance.now();

    let raf = 0;
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);

      // The hidden signal, faint until found
      const tx = target.x * w;
      const ty = target.y * h;
      const pulse = found >= 0 ? 1 : 0.18 + 0.08 * Math.sin(t * 3);
      ctx.beginPath();
      ctx.arc(tx, ty, found >= 0 ? 10 + 4 * Math.sin(t * 6) : 4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(242,193,78,${pulse})`;
      ctx.fill();

      for (let i = 0; i < N; i++) {
        const g = agents[i];
        if (found >= 0) {
          g.x += (target.x - g.x) * 0.035;
          g.y += (target.y - g.y) * 0.035;
        } else {
          g.a += (Math.random() - 0.5) * 0.5;
          g.x += Math.cos(g.a) * 0.0022;
          g.y += Math.sin(g.a) * 0.0022;
          if (g.x < 0 || g.x > 1) g.a = Math.PI - g.a;
          if (g.y < 0 || g.y > 1) g.a = -g.a;
          g.x = Math.min(1, Math.max(0, g.x));
          g.y = Math.min(1, Math.max(0, g.y));
          if (Math.hypot(g.x - target.x, (g.y - target.y) * (h / w)) < 0.012) {
            found = i;
            foundAt = t;
          }
        }
        ctx.fillStyle = i === found ? "#F2C14E" : "rgba(94,230,201,0.75)";
        ctx.fillRect(g.x * w - 1, g.y * h - 1, i === found ? 3 : 2, i === found ? 3 : 2);
      }

      if (found >= 0) {
        ctx.font = "500 13px 'IBM Plex Sans', sans-serif";
        ctx.fillStyle = "rgba(232,220,194,0.9)";
        ctx.fillText("sealed · agent #" + (found + 1), tx + 16, ty - 12);
        if (t - foundAt > 3.2) {
          found = -1;
          target = { x: 0.15 + Math.random() * 0.7, y: 0.2 + Math.random() * 0.6 };
          for (const g of agents) {
            g.x = Math.random();
            g.y = Math.random();
          }
          t0 = now;
        }
      }
      if (!reduce) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} className="fl-swarm" aria-label="Simulated agents searching a field and converging on a find" role="img" />;
}
