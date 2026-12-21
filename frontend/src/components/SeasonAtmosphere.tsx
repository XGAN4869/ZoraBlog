import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Flower2, Leaf, Snowflake, Sparkles, X } from "lucide-react";
import { useTheme } from "@/lib/theme";
import "./SeasonAtmosphere.css";

type Season = "winter" | "spring" | "summer" | "autumn";
type SeasonMode = Season | "off";

const STORAGE_KEY = "zora-home-season";

function detectCurrentSeason(): Season {
  const month = new Date().getMonth() + 1;
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

const SEASON_META: Record<SeasonMode, { label: string; short: string }> = {
  winter: { label: "冬 · 初雪", short: "冬雪" },
  spring: { label: "春 · 落樱", short: "春樱" },
  summer: { label: "夏 · 萤火", short: "夏萤" },
  autumn: { label: "秋 · 银杏", short: "秋叶" },
  off: { label: "关闭四季动效", short: "关闭" },
};

const ORDER: SeasonMode[] = ["winter", "spring", "summer", "autumn", "off"];

interface Particle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  angle: number;
  spin: number;
  alpha: number;
  variant: number;
}

function createParticle(width: number, height: number, season: Season, randomY: boolean): Particle {
  const isSummer = season === "summer";
  const baseSize = season === "winter"
    ? 2.8 + Math.random() * 4.4
    : season === "spring"
      ? 4.2 + Math.random() * 4.2
      : season === "summer"
        ? 2.2 + Math.random() * 3.0
        : 5.0 + Math.random() * 4.8;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : isSummer ? height + 16 : -16 - Math.random() * 40,
    size: baseSize,
    speedY: isSummer
      ? -(0.18 + Math.random() * 0.34)
      : season === "winter"
        ? 0.35 + Math.random() * 0.58
        : 0.42 + Math.random() * 0.62,
    speedX: (Math.random() - 0.5) * 0.22,
    swayAmp: 0.25 + Math.random() * 0.55,
    swayFreq: 0.008 + Math.random() * 0.012,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.018,
    alpha: 0.32 + Math.random() * 0.34,
    variant: Math.random(),
  };
}

function drawSnowflake(ctx: CanvasRenderingContext2D, r: number, variant: number, color: string) {
  if (variant < 0.45) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.9, r * 0.19);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    if (r > 4.2) {
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(r * 0.28, -r * 0.78);
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(-r * 0.28, -r * 0.78);
    }
    ctx.stroke();
  }
}

function drawPetal(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.82, -r * 0.7, r * 0.78, r * 0.55, 0, r);
  ctx.bezierCurveTo(-r * 0.78, r * 0.55, -r * 0.82, -r * 0.7, 0, -r);
  ctx.fill();
}

function drawGinkgo(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.7);
  ctx.quadraticCurveTo(-r * 1.05, -r * 0.1, -r * 0.55, -r * 0.85);
  ctx.quadraticCurveTo(-r * 0.12, -r * 0.45, 0, -r * 0.95);
  ctx.quadraticCurveTo(r * 0.12, -r * 0.45, r * 0.55, -r * 0.85);
  ctx.quadraticCurveTo(r * 1.05, -r * 0.1, 0, r * 0.7);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.8, r * 0.14);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.65);
  ctx.lineTo(0, r * 1.15);
  ctx.stroke();
}

function drawFirefly(ctx: CanvasRenderingContext2D, r: number, pulse: number, coreColor: string, glowColor: string) {
  const glowR = r * (2.2 + pulse * 1.1);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, glowR);
  grad.addColorStop(0, coreColor);
  grad.addColorStop(0.45, glowColor);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();
}

function SeasonIcon({ mode }: { mode: SeasonMode }) {
  if (mode === "winter") return <Snowflake size={14} />;
  if (mode === "spring") return <Flower2 size={14} />;
  if (mode === "summer") return <Sparkles size={14} />;
  if (mode === "autumn") return <Leaf size={14} />;
  return <X size={14} />;
}

export function SeasonAtmosphere() {
  const reducedMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false });

  const [mode, setMode] = useState<SeasonMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as SeasonMode | null;
      if (saved && ORDER.includes(saved)) return saved;
    } catch { /* ignore storage errors */ }
    return detectCurrentSeason();
  });

  const activeSeason: Season | null = mode === "off" || (reducedMotion && mode === detectCurrentSeason()) ? null : mode;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch { /* ignore storage errors */ }
  }, [mode]);

  useEffect(() => {
    if (!activeSeason) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = width < 700 ? 15 : 28;
    const particles: Particle[] = Array.from({ length: count }, () =>
      createParticle(width, height, activeSeason, true),
    );

    const onMove = (event: PointerEvent) => {
      pointerRef.current = { x: event.clientX, y: event.clientY, active: true };
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);

    let frameId = 0;
    let tick = 0;
    const isDark = resolvedTheme === "dark";

    const render = () => {
      if (document.hidden) {
        frameId = requestAnimationFrame(render);
        return;
      }
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += p.swayFreq;
        p.angle += p.spin;
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.phase) * p.swayAmp;

        // Gentle breeze away from cursor
        if (pointerRef.current.active) {
          const dx = p.x - pointerRef.current.x;
          const dy = p.y - pointerRef.current.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < 110 * 110) {
            const dist = Math.sqrt(distSq);
            const force = ((110 - dist) / 110) * 0.45;
            p.x += (dx / dist) * force;
            p.y += (dy / dist) * force * 0.5;
          }
        }

        // Wrap / recycle smoothly
        if (activeSeason === "summer") {
          if (p.y < -20) particles[i] = createParticle(width, height, activeSeason, false);
        } else if (p.y > height + 20) {
          particles[i] = createParticle(width, height, activeSeason, false);
        }
        if (p.x < -24) p.x = width + 20;
        if (p.x > width + 24) p.x = -20;

        // Keep center reading band softer so text stays effortlessly crisp
        const centerDist = Math.abs(p.x - width * 0.5) / (width * 0.5);
        const readingDim = width > 900 ? 0.52 + Math.min(1, centerDist) * 0.48 : 0.78;
        const pulse = 0.5 + 0.5 * Math.sin(tick * 0.03 + p.phase * 2);
        const finalAlpha = p.alpha * readingDim * (activeSeason === "summer" ? 0.45 + pulse * 0.55 : 1);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = finalAlpha;

        if (activeSeason === "winter") {
          const color = isDark ? "#e6f3ff" : "#7cb8e8";
          drawSnowflake(ctx, p.size, p.variant, color);
        } else if (activeSeason === "spring") {
          const color = isDark
            ? (p.variant > 0.5 ? "#f9a8d4" : "#fbcfe8")
            : (p.variant > 0.5 ? "#f48fb1" : "#f8bbd0");
          drawPetal(ctx, p.size, color);
        } else if (activeSeason === "summer") {
          const core = isDark ? "rgba(253, 240, 138, 0.95)" : "rgba(56, 189, 248, 0.85)";
          const glow = isDark ? "rgba(74, 222, 128, 0.35)" : "rgba(45, 212, 191, 0.25)";
          drawFirefly(ctx, p.size, pulse, core, glow);
        } else {
          const color = isDark
            ? (p.variant > 0.45 ? "#fbbf24" : "#fb923c")
            : (p.variant > 0.45 ? "#e59a24" : "#e07234");
          drawGinkgo(ctx, p.size, color);
        }

        ctx.restore();
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, [activeSeason, resolvedTheme]);

  const cycleSeason = () => {
    setMode((current) => ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]);
  };

  return (
    <>
      {activeSeason && (
        <canvas
          ref={canvasRef}
          className="season-canvas"
          aria-hidden="true"
        />
      )}
      <button
        type="button"
        className={`season-pill season-${mode}`}
        onClick={cycleSeason}
        aria-label={`当前四季氛围：${SEASON_META[mode].label}，点击切换`}
        title={`${SEASON_META[mode].label}（点击切换冬/春/夏/秋/关）`}
      >
        <SeasonIcon mode={mode} />
        <span>{SEASON_META[mode].short}</span>
      </button>
    </>
  );
}
