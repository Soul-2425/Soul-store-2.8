"use client";

import { useEffect, useRef } from "react";
import { Gamepad2, MonitorPlay, Ticket } from "lucide-react";

function AiChipIcon() {
  return (
    <svg viewBox="0 0 28 28" className="h-7 w-7" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="aiChipGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFD24D" />
          <stop offset="100%" stopColor="#FF3B5C" />
        </linearGradient>
      </defs>
      <path
        d="M10 3v3M14 3v3M18 3v3M10 22v3M14 22v3M18 22v3M3 10h3M3 14h3M3 18h3M22 10h3M22 14h3M22 18h3"
        stroke="url(#aiChipGrad)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect
        x="6.5"
        y="6.5"
        width="15"
        height="15"
        rx="3"
        stroke="url(#aiChipGrad)"
        strokeWidth="1.7"
      />
      <text
        x="14"
        y="16.8"
        textAnchor="middle"
        fill="#FFD24D"
        fontSize="8.2"
        fontWeight="700"
        fontFamily="monospace"
      >
        AI
      </text>
    </svg>
  );
}

function OrganicFloralIcon() {
  return (
    <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none" aria-hidden="true">
      <path
        d="M14 14C14 10 17.5 6.5 20.5 8.5C23 10.2 19.5 14 14 14ZM14 14C10 14 6.5 10.5 8.5 7.5C10.2 5 14 8.5 14 14ZM14 14C14 18 10.5 21.5 7.5 19.5C5 17.8 8.5 14 14 14ZM14 14C18 14 21.5 17.5 19.5 20.5C17.8 23 14 19.5 14 14Z"
        stroke="#FF4D6D"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="14" r="1.6" fill="#FFB72B" />
    </svg>
  );
}

const BADGES = [
  {
    id: "gaming",
    baseX: 22,
    baseY: 22,
    ampPxX: 11,
    ampPxY: 12,
    phase: 0,
    glow: "rgba(255, 90, 95, 0.35)",
    render: () => <Gamepad2 className="h-6 w-6 text-[#FF8C6B] drop-shadow-[0_0_8px_rgba(255,90,95,0.8)]" />,
  },
  {
    id: "streaming",
    baseX: 73,
    baseY: 16,
    ampPxX: 10,
    ampPxY: 11,
    phase: 1.4,
    glow: "rgba(255, 110, 90, 0.35)",
    render: () => <MonitorPlay className="h-6 w-6 text-[#FF7B6B] drop-shadow-[0_0_8px_rgba(255,90,95,0.75)]" />,
  },
  {
    id: "ticket",
    baseX: 84,
    baseY: 53,
    ampPxX: 12,
    ampPxY: 10,
    phase: 2.5,
    glow: "rgba(255, 183, 43, 0.35)",
    render: () => <Ticket className="h-6 w-6 text-[#FFD24D] drop-shadow-[0_0_8px_rgba(255,183,43,0.8)]" />,
  },
  {
    id: "ai",
    baseX: 69,
    baseY: 81,
    ampPxX: 10,
    ampPxY: 12,
    phase: 3.8,
    glow: "rgba(255, 183, 43, 0.32)",
    render: () => <AiChipIcon />,
  },
  {
    id: "floral",
    baseX: 11,
    baseY: 58,
    ampPxX: 11,
    ampPxY: 11,
    phase: 5.1,
    glow: "rgba(255, 45, 85, 0.35)",
    render: () => <OrganicFloralIcon />,
  },
] as const;

export function SoulVortex() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const badgeRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let isRunning = false;
    let isInViewport = true;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const width = 560;
    const height = 430;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = width * 0.49;
    const cy = height * 0.51;
    const orbR = 88;

    // Precalcular gradientes estáticos una sola vez (evita ~960 asignaciones GC por segundo)
    const leftHaze = ctx.createRadialGradient(cx - 120, cy + 10, 10, cx - 120, cy + 10, 190);
    leftHaze.addColorStop(0, "rgba(255, 45, 85, 0.22)");
    leftHaze.addColorStop(1, "rgba(18, 13, 12, 0)");

    const rightHaze = ctx.createRadialGradient(cx + 130, cy - 10, 10, cx + 130, cy - 10, 200);
    rightHaze.addColorStop(0, "rgba(255, 183, 43, 0.20)");
    rightHaze.addColorStop(1, "rgba(18, 13, 12, 0)");

    const ribbonGrad = ctx.createLinearGradient(0, cy, width, cy);
    ribbonGrad.addColorStop(0, "rgba(255, 45, 85, 0)");
    ribbonGrad.addColorStop(0.18, "rgba(255, 55, 95, 0.20)");
    ribbonGrad.addColorStop(0.45, "rgba(255, 115, 50, 0.16)");
    ribbonGrad.addColorStop(0.78, "rgba(255, 195, 75, 0.22)");
    ribbonGrad.addColorStop(1, "rgba(255, 210, 100, 0)");

    const innerBg = ctx.createRadialGradient(cx, cy, 4, cx, cy, orbR);
    innerBg.addColorStop(0, "rgba(255, 250, 232, 0.96)");
    innerBg.addColorStop(0.24, "rgba(255, 185, 55, 0.78)");
    innerBg.addColorStop(0.58, "rgba(235, 35, 70, 0.52)");
    innerBg.addColorStop(1, "rgba(32, 10, 18, 0.72)");

    const armG = ctx.createRadialGradient(cx, cy, 4, cx, cy, orbR);
    armG.addColorStop(0, "rgba(255, 255, 240, 0.98)");
    armG.addColorStop(0.45, "rgba(255, 145, 35, 0.72)");
    armG.addColorStop(1, "rgba(255, 45, 85, 0)");

    const rimGrad = ctx.createLinearGradient(cx - orbR, cy - orbR, cx + orbR, cy + orbR);
    rimGrad.addColorStop(0, "rgba(255, 240, 210, 0.65)");
    rimGrad.addColorStop(0.5, "rgba(255, 160, 60, 0.25)");
    rimGrad.addColorStop(1, "rgba(255, 65, 95, 0.55)");

    const embers = Array.from({ length: 40 }, (_, i) => ({
      x: (i * 73) % width,
      y: (i * 47) % height,
      size: 0.9 + (i % 3) * 0.85,
      speedY: 4 + (i % 5) * 2.5,
      phase: i * 0.85,
      color: i % 3 === 0 ? "#FFF5D6" : i % 3 === 1 ? "#FFB72B" : "#FF4D6D",
    }));

    const rings = [
      { rx: 162, ry: 56, tilt: -0.36, speed: 0.55, c1: "#FF2D55", c2: "#FFD24D", w: 2.4 },
      { rx: 148, ry: 60, tilt: 0.52, speed: -0.48, c1: "#FFB72B", c2: "#FF2D55", w: 2.2 },
      { rx: 136, ry: 50, tilt: 1.24, speed: 0.62, c1: "#FF5E7E", c2: "#FFA800", w: 1.9 },
      { rx: 122, ry: 46, tilt: -1.14, speed: -0.52, c1: "#FFD24D", c2: "#FF2D55", w: 1.6 },
    ].map((ring) => {
      const grad = ctx.createLinearGradient(-ring.rx, 0, ring.rx, 0);
      grad.addColorStop(0, ring.c1);
      grad.addColorStop(0.5, ring.c2);
      grad.addColorStop(1, ring.c1);
      return { ...ring, grad };
    });

    const drawRingHalf = (
      ring: (typeof rings)[number],
      t: number,
      front: boolean
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ring.tilt + Math.sin(t * 0.3 + ring.tilt) * 0.06);

      const startA = front ? 0 : Math.PI;
      const endA = front ? Math.PI : Math.PI * 2;

      ctx.beginPath();
      ctx.ellipse(0, 0, ring.rx, ring.ry, 0, startA, endA);
      ctx.strokeStyle = ring.grad;
      ctx.globalAlpha = front ? 0.24 : 0.12;
      ctx.lineWidth = ring.w * 4.2;
      ctx.stroke();

      ctx.globalAlpha = front ? 0.92 : 0.42;
      ctx.lineWidth = ring.w;
      ctx.stroke();

      const eAngle = ((t * ring.speed * 1.8) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const isFrontDot = eAngle >= 0 && eAngle <= Math.PI;
      if (isFrontDot === front) {
        const ex = Math.cos(eAngle) * ring.rx;
        const ey = Math.sin(eAngle) * ring.ry;
        const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 16);
        g.addColorStop(0, "rgba(255,255,245,1)");
        g.addColorStop(0.4, "rgba(255,205,90,0.75)");
        g.addColorStop(1, "rgba(255,45,85,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ex, ey, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawFrame = (timeMs: number) => {
      const t = timeMs * 0.001;
      ctx.clearRect(0, 0, width, height);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      ctx.fillStyle = leftHaze;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = rightHaze;
      ctx.fillRect(0, 0, width, height);

      for (let layer = 0; layer < 5; layer++) {
        const yOff = (layer - 2) * 14;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 12) {
          const wave =
            Math.sin(x * 0.013 + t * (0.75 + layer * 0.12) + layer * 0.9) * (24 + layer * 5) +
            Math.cos(x * 0.022 - t * 0.55 + layer) * 9;
          const y = cy + yOff + wave;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = ribbonGrad;
        ctx.lineWidth = layer < 3 ? 26 - layer * 5 : 2.2;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      for (const ring of rings) {
        drawRingHalf(ring, t, false);
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, orbR, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = innerBg;
      ctx.fillRect(cx - orbR, cy - orbR, orbR * 2, orbR * 2);

      for (let arm = 0; arm < 4; arm++) {
        ctx.beginPath();
        const baseA = t * 1.1 + (arm * Math.PI * 2) / 4;
        for (let s = 0; s <= 36; s++) {
          const frac = s / 36;
          const r = 4 + frac * (orbR - 4);
          const a = baseA + frac * 4.5;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = armG;
        ctx.lineWidth = 4.2;
        ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, orbR, 0, Math.PI * 2);
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, orbR - 7, Math.PI * 1.08, Math.PI * 1.48);
      ctx.strokeStyle = "rgba(255, 250, 235, 0.45)";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.stroke();

      for (const ring of rings) {
        drawRingHalf(ring, t, true);
      }

      const pulse = 1 + Math.sin(t * 2.8) * 0.08;
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 32 * pulse);
      core.addColorStop(0, "rgba(255, 255, 248, 1)");
      core.addColorStop(0.35, "rgba(255, 226, 138, 0.9)");
      core.addColorStop(0.75, "rgba(255, 95, 50, 0.35)");
      core.addColorStop(1, "rgba(255, 45, 85, 0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, 32 * pulse, 0, Math.PI * 2);
      ctx.fill();

      for (const p of embers) {
        const py = ((p.y - t * p.speedY) % height + height) % height;
        const px = p.x + Math.sin(t * 0.8 + p.phase) * 10;
        const alpha = 0.25 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.2 + p.phase));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Animar badges exclusivamente en GPU (translate3d) sin mutar left/top (0 reflows)
      BADGES.forEach((b, idx) => {
        const el = badgeRefs.current[idx];
        if (!el) return;
        const dx = Math.cos(t * 0.75 + b.phase) * b.ampPxX;
        const dy = Math.sin(t * 1.05 + b.phase) * b.ampPxY;
        el.style.transform = `translate3d(calc(-50% + ${dx.toFixed(2)}px), calc(-50% + ${dy.toFixed(2)}px), 0)`;
      });
    };

    const loop = (timeMs: number) => {
      if (!isRunning) return;
      drawFrame(timeMs);
      rafId = window.requestAnimationFrame(loop);
    };

    const updateRunState = () => {
      const shouldRun = !prefersReducedMotion && isInViewport && !document.hidden;
      if (shouldRun && !isRunning) {
        isRunning = true;
        rafId = window.requestAnimationFrame(loop);
      } else if (!shouldRun && isRunning) {
        isRunning = false;
        window.cancelAnimationFrame(rafId);
      }
    };

    if (prefersReducedMotion) {
      drawFrame(0);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        isInViewport = entries[0]?.isIntersecting ?? true;
        updateRunState();
      },
      { threshold: 0.05 }
    );
    observer.observe(container);
    document.addEventListener("visibilitychange", updateRunState);

    updateRunState();

    return () => {
      isRunning = false;
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateRunState);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative mx-auto flex h-[340px] w-full max-w-[560px] items-center justify-center sm:h-[430px]"
    >
      <canvas ref={canvasRef} className="h-full w-full object-contain" />

      {BADGES.map((b, idx) => (
        <div
          key={b.id}
          ref={(el) => {
            badgeRefs.current[idx] = el;
          }}
          style={{
            left: `${b.baseX}%`,
            top: `${b.baseY}%`,
            transform: "translate3d(-50%, -50%, 0)",
            boxShadow: `0 0 26px ${b.glow}, inset 0 1px 0 rgba(255,255,255,0.28)`,
          }}
          className="pointer-events-none absolute z-20 flex h-13 w-13 items-center justify-center rounded-2xl border border-white/25 bg-[rgba(22,16,18,0.72)] backdrop-blur-sm will-change-transform sm:h-15 sm:w-15"
        >
          {b.render()}
        </div>
      ))}
    </div>
  );
}
