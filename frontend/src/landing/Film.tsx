import { useEffect, useRef, useState } from "react";

/**
 * A scroll-driven film in ten scenes. One sticky stage renders every frame on
 * a canvas from the (smoothed) scroll position; captions fade in and out like
 * subtitles and title cards. Scrolling back rewinds it.
 */

type Caption = { title?: string; line?: string; big?: boolean; mono?: string };
const SCENES: Caption[] = [
  { line: "1610. A man points a telescope at Saturn", title: "and sees something no one has seen." },
  { line: "He isn’t sure yet.", title: "If he tells, someone takes it. If he waits, he loses it." },
  { line: "So he publishes this, and reveals it months later:", mono: "smaismrmilmepoetaleumibunenugttauiras", title: "“I have observed the highest planet three-formed.”" },
  { line: "Four hundred years later,", title: "we still can’t prove what we found without giving it away." },
  { line: "A rover on Mars takes orders from a contract.", title: "Its contract has a bug: anyone can steer it." },
  { line: "A hunter finds it and seals it.", title: "Only a hash goes on-chain. Priority, fixed forever." },
  { line: "Guardians pull the brake.", title: "Every move is rejected. The pause expires on its own." },
  { line: "The report is revealed. The contract checks it.", title: "And pays. No emails. No trust." },
  { line: "Every protocol has an emergency switch.", title: "None of them has an alarm." },
  { big: true, title: "First Light", line: "The one who sees it first, gets paid." },
];
const N = SCENES.length;


// ---------------------------------------------------------------- helpers
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function Film({ onEnd }: { onEnd?: () => void }) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [scene, setScene] = useState(0);
  const [local, setLocal] = useState(0);

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Stars in a unit cube; the camera flies through z.
    const r = rand(7);
    const stars = Array.from({ length: 1600 }, () => ({ x: r() * 2 - 1, y: r() * 2 - 1, z: r(), m: r() }));
    // Protocol nodes for the pull-back.
    const nodes = Array.from({ length: 260 }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.pow(r(), 0.6);
      return { a, d, s: r() };
    });
    // Particles for the seal and the payout.
    const parts = Array.from({ length: 420 }, () => ({ a: r() * Math.PI * 2, d: 0.4 + r() * 1.4, o: r() }));

    let target = 0, p = 0, raf = 0, last = performance.now(), cam = 0;

    const read = () => {
      const el = wrap.current!;
      const rect = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      target = clamp(-rect.top / total);
    };
    read();
    window.addEventListener("scroll", read, { passive: true });

    const drawStars = (speed: number, alpha: number, cx: number, cy: number, fov: number) => {
      for (const s of stars) {
        let z = (s.z - cam) % 1;
        if (z <= 0) z += 1;
        const k = fov / z;
        const x = cx + s.x * k * w * 0.5;
        const y = cy + s.y * k * h * 0.5;
        if (x < -50 || x > w + 50 || y < -50 || y > h + 50) continue;
        const size = (1 - z) * 2.2 * (0.5 + s.m);
        const a = alpha * (1 - z) * (0.6 + 0.4 * s.m);
        if (speed > 0.02) {
          const k2 = fov / Math.min(1, z + speed * 0.25);
          const x2 = cx + s.x * k2 * w * 0.5;
          const y2 = cy + s.y * k2 * h * 0.5;
          ctx.strokeStyle = `rgba(232,220,194,${a})`;
          ctx.lineWidth = size;
          ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x, y); ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(232,220,194,${a})`;
          ctx.fillRect(x, y, size, size);
        }
      }
    };

    const saturn = (x: number, y: number, R: number, alpha: number, ears: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      const ringRx = R * mix(2.25, 2.4, ears), ringRy = R * mix(0.5, 0.36, ears);
      const back = () => {
        ctx.beginPath();
        ctx.ellipse(x, y, ringRx, ringRy, -0.32, Math.PI, Math.PI * 2);
        ctx.strokeStyle = "rgba(242,193,78,.55)"; ctx.lineWidth = R * 0.16; ctx.stroke();
      };
      const front = () => {
        ctx.beginPath();
        ctx.ellipse(x, y, ringRx, ringRy, -0.32, 0, Math.PI);
        ctx.strokeStyle = "rgba(242,193,78,.8)"; ctx.lineWidth = R * 0.16; ctx.stroke();
      };
      back();
      const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R);
      g.addColorStop(0, "#f7dfa3"); g.addColorStop(0.55, "#c9934a"); g.addColorStop(1, "#3a2414");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      for (let i = -2; i <= 2; i++) {
        ctx.strokeStyle = `rgba(90,55,25,${0.18 - Math.abs(i) * 0.03})`;
        ctx.lineWidth = R * 0.07;
        ctx.beginPath(); ctx.ellipse(x, y + i * R * 0.28, R * Math.sqrt(1 - Math.pow(i * 0.28, 2)), R * 0.06, 0, 0, Math.PI * 2); ctx.stroke();
      }
      front();
      ctx.restore();
    };

    const mars = (horizonY: number, alpha: number, alarm: number, frozen: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      const R = w * 1.6;
      const g = ctx.createRadialGradient(w * 0.4, horizonY + R * 0.15, R * 0.2, w * 0.5, horizonY + R, R);
      g.addColorStop(0, "#c4613f"); g.addColorStop(0.5, "#7e2f21"); g.addColorStop(1, "#2a0f0b");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(w * 0.5, horizonY + R, R, 0, Math.PI * 2); ctx.fill();
      // atmosphere glow
      const atm = ctx.createLinearGradient(0, horizonY - 80, 0, horizonY + 10);
      atm.addColorStop(0, "rgba(255,140,90,0)"); atm.addColorStop(1, "rgba(255,140,90,.25)");
      ctx.fillStyle = atm; ctx.fillRect(0, horizonY - 80, w, 90);
      // cliff on the right
      ctx.fillStyle = "rgba(20,6,4,.85)";
      ctx.beginPath(); ctx.moveTo(w * 0.86, horizonY + 6); ctx.lineTo(w, horizonY - 4); ctx.lineTo(w, h); ctx.lineTo(w * 0.8, h); ctx.closePath(); ctx.fill();
      if (alarm > 0) {
        const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
        v.addColorStop(0, "rgba(255,90,95,0)"); v.addColorStop(1, `rgba(255,90,95,${0.45 * alarm})`);
        ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
      }
      if (frozen > 0) {
        ctx.fillStyle = `rgba(190,225,255,${0.28 * frozen})`;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    };

    const rover = (x: number, y: number, s: number, tint: string, wobble: number) => {
      ctx.save();
      ctx.translate(x, y + Math.sin(wobble) * s * 0.03);
      ctx.fillStyle = tint;
      ctx.fillRect(-s * 0.5, -s * 0.35, s, s * 0.32);
      ctx.fillStyle = "#f2c14e";
      ctx.fillRect(-s * 0.08, -s * 0.62, s * 0.16, s * 0.28);
      ctx.fillRect(-s * 0.2, -s * 0.66, s * 0.4, s * 0.07);
      ctx.fillStyle = tint;
      for (const dx of [-0.36, 0, 0.36]) { ctx.beginPath(); ctx.arc(dx * s, 0, s * 0.13, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      p += (target - p) * (reduce ? 1 : 1 - Math.pow(0.0009, dt));
      const sp = p * N;
      const sc = Math.min(N - 1, Math.floor(sp));
      const t = sp - sc;
      setScene(sc); setLocal(t);

      // Camera speed per scene: drift, approach, warp, cruise, pull back.
      const warp = sc === 3 ? Math.sin(t * Math.PI) : 0;
      const speed = sc === 3 ? 0.2 + warp * 1.2 : sc === 0 ? 0.004 : 0.012;
      if (!reduce) cam += speed * dt * (sc === 3 ? 3 : 1);

      ctx.fillStyle = "#03050f"; ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      const m = Math.min(w, h);

      // ---- stars (always), with the telescope iris in scene 0
      const starAlpha = sc === 0 ? ease(clamp((t - 0.25) / 0.6)) : sc >= 4 && sc <= 7 ? 0.35 : 1;
      drawStars(warp, starAlpha, cx, cy, 0.18);

      if (sc === 0) {
        // the first point of light
        const glow = ease(clamp(t / 0.35));
        const R = 2 + glow * 6;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 20);
        g.addColorStop(0, `rgba(255,236,190,${0.95 * glow})`); g.addColorStop(1, "rgba(255,236,190,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 20, 0, Math.PI * 2); ctx.fill();
        // iris ring opening
        const ir = m * mix(0.02, 0.9, ease(clamp((t - 0.3) / 0.65)));
        ctx.strokeStyle = `rgba(242,193,78,${0.6 * (1 - clamp((t - 0.6) / 0.4))})`;
        ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, ir, 0, Math.PI * 2); ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = "destination-in";
        const mask = ctx.createRadialGradient(cx, cy, ir * 0.85, cx, cy, ir);
        mask.addColorStop(0, "rgba(0,0,0,1)"); mask.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = mask; ctx.fillRect(0, 0, w, h); ctx.restore();
      }

      if (sc === 1 || sc === 2) {
        const tt = sc === 1 ? ease(t) : 1;
        const R = m * mix(0.02, 0.14, tt) * (sc === 2 ? mix(1, 1.05, t) : 1);
        saturn(cx + w * 0.18 * (1 - tt), cy + (sc === 2 ? h * 0.12 : -h * 0.06), R, sc === 1 ? clamp(t * 3) : 1, sc === 1 ? 1 - tt : 0);
      }

      if (sc >= 4 && sc <= 7) {
        const rise = sc === 4 ? ease(clamp(t / 0.4)) : 1;
        const horizon = mix(h * 1.1, h * 0.56, rise);
        const alarm = sc === 4 ? clamp((t - 0.4) / 0.3) * (0.6 + 0.4 * Math.sin(now / 160)) : sc === 5 ? 0.35 : 0;
        const frozen = sc === 6 ? ease(clamp(t / 0.25)) : sc === 7 ? 1 - ease(clamp(t / 0.3)) : 0;
        mars(horizon, 1, alarm, frozen);
        // rover: drives toward the cliff in 4 and 5, frozen in 6
        const drive = sc === 4 ? ease(clamp((t - 0.35) / 0.65)) * 0.55 : sc === 5 ? 0.55 + t * 0.12 : 0.67;
        const rx = mix(w * 0.18, w * 0.82, drive);
        rover(rx, horizon + h * 0.045, m * 0.1, frozen > 0.5 ? "#dff1ff" : "#e8dcc2", sc === 6 ? 0 : now / 120);

        if (sc === 5) {
          // particles converge into a seal
          const k = ease(clamp(t / 0.6));
          const R = m * 0.15;
          const sx = cx, sy = h * 0.3;
          for (const q of parts) {
            const d = mix(q.d * m, R, k);
            const a = q.a + t * (1 - k) * 2;
            ctx.fillStyle = `rgba(94,230,201,${0.4 + 0.6 * q.o})`;
            ctx.fillRect(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.9, 2, 2);
          }
          if (k > 0.85) {
            ctx.strokeStyle = "rgba(94,230,201,.9)"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2); ctx.stroke();
            ctx.font = `500 ${clamp(m / 60, 9, 13)}px "IBM Plex Mono", monospace`;
            ctx.fillStyle = "rgba(94,230,201,.95)"; ctx.textAlign = "center";
            ctx.fillText("f08a1f6363be8e…a24a8ed825", sx, sy + 5);
          }
        }

        if (sc === 6 && frozen > 0.4) {
          const bw = clamp(w * 0.5, 260, 520);
          ctx.fillStyle = "rgba(255,90,95,.95)";
          const bx = cx - bw / 2, by = h * 0.22;
          ctx.beginPath(); ctx.roundRect(bx, by, bw, 48, 24); ctx.fill();
          ctx.fillStyle = "#1a0506"; ctx.textAlign = "center";
          ctx.font = `600 ${clamp(m / 40, 13, 18)}px "IBM Plex Sans", sans-serif`;
          ctx.fillText("Paused by guardians · window closes on its own", cx, by + 30);
        }

        if (sc === 7) {
          // a stream of gold from the vault to the hunter
          const k = clamp(t / 0.8);
          const vx = w * 0.2, vy = h * 0.28, hx = w * 0.8, hy = h * 0.28;
          for (let i = 0; i < 140; i++) {
            const u = (i / 140 + now / 2400) % 1;
            if (u > k) continue;
            const x = mix(vx, hx, u);
            const y = mix(vy, hy, u) - Math.sin(u * Math.PI) * h * 0.14;
            ctx.fillStyle = `rgba(242,193,78,${0.9 - u * 0.4})`;
            ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
          }
          for (const [px, py, col] of [[vx, vy, "rgba(232,220,194,.9)"], [hx, hy, "rgba(242,193,78,1)"]] as const) {
            ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
          }
          ctx.font = `500 ${clamp(m / 42, 12, 17)}px "IBM Plex Sans", sans-serif`;
          ctx.fillStyle = "rgba(232,220,194,.92)"; ctx.textAlign = "center";
          ctx.fillText("vault", vx, vy + 34);
          ctx.fillText("hunter · 100 ₳ + deposit", hx, hy + 34);
          ctx.fillStyle = "rgba(242,193,78,.9)";
          ctx.fillText("treasury · 2.5 ₳", cx, vy - h * 0.16);
        }
      }

      if (sc === 8) {
        // pull back: the rover's world becomes one star among many protocols
        const k = ease(t);
        const R = m * mix(0.05, 0.42, k);
        for (const n of nodes) {
          const x = cx + Math.cos(n.a) * n.d * R * 1.4;
          const y = cy + Math.sin(n.a) * n.d * R;
          const lit = clamp((t - n.d * 0.6) / 0.25);
          if (lit > 0) {
            ctx.strokeStyle = `rgba(242,193,78,${0.18 * lit})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
          }
          ctx.fillStyle = lit > 0.5 ? "rgba(94,230,201,.95)" : "rgba(232,220,194,.6)";
          ctx.fillRect(x - 1.2, y - 1.2, 2.4 + n.s, 2.4 + n.s);
        }
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, m * 0.08);
        g.addColorStop(0, "rgba(242,193,78,1)"); g.addColorStop(1, "rgba(242,193,78,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, m * 0.08, 0, Math.PI * 2); ctx.fill();
      }

      if (sc === 9) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, m * 0.7);
        g.addColorStop(0, `rgba(242,193,78,${0.12 * ease(clamp(t * 2))})`); g.addColorStop(1, "rgba(242,193,78,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", read);
    };
  }, []);

  const cap = SCENES[scene];
  const fade = scene === N - 1 ? clamp(local / 0.25) : clamp(local / 0.18) * clamp((1 - local) / 0.18);
  const bars = clamp((scene + local) / 0.4);

  return (
    <div ref={wrap} className="fl-film" style={{ height: `${N * 120 + 100}vh` }}>
      <div className="fl-stage">
        <canvas ref={canvas} className="fl-film-canvas" aria-hidden="true" />
        <div className="fl-grain" aria-hidden="true" />
        <div className="fl-bar fl-bar-top" style={{ transform: `scaleY(${bars})` }} aria-hidden="true" />
        <div className="fl-bar fl-bar-bottom" style={{ transform: `scaleY(${bars})` }} aria-hidden="true" />

        <div
          key={scene}
          className={`fl-caption${cap.big ? " is-title" : ""}${scene === 2 ? " is-high" : ""}`}
          style={{ opacity: fade, transform: `translateY(${(1 - fade) * 14}px)` }}
          aria-live="polite"
        >
          {cap.line && <p className="fl-caption-line">{cap.line}</p>}
          {cap.mono && (
            <p className={`fl-caption-mono${scene === 2 && local > 0.45 ? " is-solved" : ""}`}>
              {scene === 2 && local > 0.45 ? "Altissimum planetam tergeminum observavi" : cap.mono}
            </p>
          )}
          {cap.title && (cap.big ? <h1>{cap.title}</h1> : <p className="fl-caption-title">{cap.title}</p>)}
          {cap.big && local > 0.5 && (
            <div className="fl-caption-actions">
              <a className="fl-btn fl-btn-primary" href="#play" onClick={onEnd}>
                Play it yourself
              </a>
              <a className="fl-btn fl-btn-ghost" href="#mission-control">
                See it live on preprod
              </a>
            </div>
          )}
        </div>

        <div className="fl-timeline" aria-hidden="true">
          {SCENES.map((_, i) => (
            <span key={i} className={i < scene ? "is-past" : i === scene ? "is-now" : ""}>
              <i style={{ transform: `scaleX(${i < scene ? 1 : i === scene ? local : 0})` }} />
            </span>
          ))}
        </div>
        {scene === 0 && local < 0.12 && <div className="fl-scroll-hint">Scroll to play</div>}
      </div>
    </div>
  );
}
