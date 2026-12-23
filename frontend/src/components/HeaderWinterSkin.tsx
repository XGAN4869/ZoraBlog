import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { Snowflake } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import "./HeaderWinterSkin.css";

type FlakeKind = "crystal" | "sparkle" | "dot";

interface HeaderFlake {
  x: number;
  y: number;
  size: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  angle: number;
  spin: number;
  alpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  kind: FlakeKind;
  tint: number;
}

function pickKind(roll: number): FlakeKind {
  if (roll < 0.34) return "crystal";
  if (roll < 0.56) return "sparkle";
  return "dot";
}

function sampleSnowDepth(x: number): number {
  const drift = 0.5 + 0.5 * Math.sin(x * 0.029 + 0.6);
  const mound = 0.5 + 0.5 * Math.sin(x * 0.074 + 2.1);
  const ripple = 0.5 + 0.5 * Math.sin(x * 0.143 + 4.3);
  const grain = 0.5 + 0.5 * Math.sin(x * 0.268 + 1.2);
  const lobe = Math.abs(Math.sin(x * 0.047 + 1.4));
  return 2.0 + drift * 1.9 + mound * 1.6 + ripple * 1.15 + grain * 0.65 + lobe * 1.1;
}

function sampleSecondarySnowDepth(x: number): number {
  const drift = 0.5 + 0.5 * Math.sin(x * 0.036 + 2.7);
  const mound = 0.5 + 0.5 * Math.sin(x * 0.091 + 0.5);
  const ripple = 0.5 + 0.5 * Math.sin(x * 0.182 + 3.4);
  return 1.6 + drift * 1.8 + mound * 1.35 + ripple * 0.9;
}

function createFlake(width: number, height: number, scatterY: boolean): HeaderFlake {
  const kind = pickKind(Math.random());
  const depth = 0.45 + Math.random() * 0.55;
  const size =
    kind === "crystal"
      ? (2.9 + Math.random() * 2.8) * depth
      : kind === "sparkle"
        ? (2.4 + Math.random() * 2.3) * depth
        : (1.1 + Math.random() * 1.6) * depth;

  const x = Math.random() * width;
  const rimDepth = sampleSnowDepth(x);

  return {
    x,
    y: scatterY ? rimDepth + Math.random() * Math.max(20, height - rimDepth - 10) : rimDepth - 1 + Math.random() * 4,
    size,
    speedY: (16 + Math.random() * 22) * depth,
    driftX: (Math.random() - 0.5) * 7,
    swayAmp: 6 + Math.random() * 12,
    swaySpeed: 0.7 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.65,
    alpha: kind === "dot" ? 0.36 + Math.random() * 0.38 : 0.48 + Math.random() * 0.4,
    twinklePhase: Math.random() * Math.PI * 2,
    twinkleSpeed: 1.3 + Math.random() * 1.8,
    kind,
    tint: Math.random(),
  };
}

function pickColor(isDark: boolean, tint: number): string {
  if (isDark) {
    if (tint < 0.55) return "#f0f8ff";
    if (tint < 0.82) return "#bae6fd";
    return "#c7d2fe";
  }
  if (tint < 0.55) return "#93c5fd";
  if (tint < 0.84) return "#7dd3fc";
  return "#a5b4fc";
}

function drawCrystalFlake(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.7, r * 0.17);
  ctx.lineCap = "round";

  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    if (r >= 2.6) {
      const branchStart = -r * 0.56;
      const branchTipY = -r * 0.8;
      const branchSpan = r * 0.28;
      ctx.moveTo(0, branchStart);
      ctx.lineTo(branchSpan, branchTipY);
      ctx.moveTo(0, branchStart);
      ctx.lineTo(-branchSpan, branchTipY);
    }
    ctx.stroke();
  }

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.55, r * 0.16), 0, Math.PI * 2);
  ctx.fill();
}

function drawGeminiSparkle(ctx: CanvasRenderingContext2D, r: number, color: string) {
  const inner = r * 0.24;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(inner, -inner, r, 0);
  ctx.quadraticCurveTo(inner, inner, 0, r);
  ctx.quadraticCurveTo(-inner, inner, -r, 0);
  ctx.quadraticCurveTo(-inner, -inner, 0, -r);
  ctx.closePath();
  ctx.fill();
}

function drawFrostDot(ctx: CanvasRenderingContext2D, r: number, color: string) {
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.1);
  halo.addColorStop(0, color);
  halo.addColorStop(0.5, color);
  halo.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
}

export function HeaderWinterOverlay() {
  const reducedMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = overlayRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = resolvedTheme === "dark";
    const edgeRimY = 1;
    let width = host.clientWidth || window.innerWidth;
    let height = canvas.clientHeight || 132;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let flakes: HeaderFlake[] = [];

    const syncCanvasSize = () => {
      width = Math.max(320, host.clientWidth || window.innerWidth);
      height = Math.max(88, canvas.clientHeight || (width <= 680 ? 96 : 132));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = Math.min(52, Math.max(18, Math.round(width / 29)));
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () =>
          createFlake(width, height, true),
        );
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) {
          flakes.push(createFlake(width, height, true));
        }
      } else if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }
    };

    const drawDownwardSnowDrift = () => {
      const step = 3;

      // Soft back frost layer bulging gently downward
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = 0; x <= width; x += step) {
        ctx.lineTo(x, sampleSecondarySnowDepth(x) + 1.1);
      }
      ctx.lineTo(width, 0);
      ctx.closePath();

      const backGrad = ctx.createLinearGradient(0, 0, 0, 10);
      if (isDark) {
        backGrad.addColorStop(0, "rgba(186, 230, 253, 0.14)");
        backGrad.addColorStop(1, "rgba(147, 197, 253, 0.05)");
      } else {
        backGrad.addColorStop(0, "rgba(219, 238, 255, 0.30)");
        backGrad.addColorStop(1, "rgba(224, 242, 254, 0.10)");
      }
      ctx.fillStyle = backGrad;
      ctx.fill();

      // Main organic downward-bulging snow overhang (anchored flush to glass bottom border)
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = 0; x <= width; x += step) {
        ctx.lineTo(x, sampleSnowDepth(x));
      }
      ctx.lineTo(width, 0);
      ctx.closePath();

      const mainGrad = ctx.createLinearGradient(0, 0, 0, 10);
      if (isDark) {
        mainGrad.addColorStop(0, "rgba(224, 242, 254, 0.26)");
        mainGrad.addColorStop(0.55, "rgba(186, 230, 253, 0.28)");
        mainGrad.addColorStop(1, "rgba(147, 197, 253, 0.16)");
      } else {
        mainGrad.addColorStop(0, "rgba(232, 245, 255, 0.52)");
        mainGrad.addColorStop(0.58, "rgba(196, 226, 255, 0.42)");
        mainGrad.addColorStop(1, "rgba(186, 220, 254, 0.22)");
      }
      ctx.fillStyle = mainGrad;
      ctx.fill();

      // Crisp translucent snow-drift contour edge along the downward bumps
      ctx.beginPath();
      for (let x = 0; x <= width; x += step) {
        const y = sampleSnowDepth(x);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = isDark
        ? "rgba(224, 242, 254, 0.46)"
        : "rgba(147, 197, 253, 0.44)";
      ctx.lineWidth = 1.1;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    };

    const renderFrame = (dt: number, animate: boolean) => {
      ctx.clearRect(0, 0, width, height);
      drawDownwardSnowDrift();

      const fallSpan = Math.max(1, height - edgeRimY);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (animate) {
          f.phase += f.swaySpeed * dt;
          f.twinklePhase += f.twinkleSpeed * dt;
          f.angle += f.spin * dt;
          f.y += f.speedY * dt;
          f.x += (f.driftX + Math.sin(f.phase) * f.swayAmp) * dt;

          if (f.y > height + 6) {
            flakes[i] = createFlake(width, height, false);
            continue;
          }
          if (f.x < -12) f.x = width + 10;
          if (f.x > width + 12) f.x = -10;
        }

        const progress = Math.min(1, Math.max(0, (f.y - edgeRimY) / fallSpan));
        const fadeIn = Math.min(1, progress / 0.14);
        const fadeOut = progress <= 0.45 ? 1 : Math.pow(1 - (progress - 0.45) / 0.55, 1.55);
        const twinkle = 0.74 + 0.26 * Math.sin(f.twinklePhase);
        const finalAlpha = f.alpha * fadeIn * fadeOut * twinkle;

        if (finalAlpha <= 0.015) continue;

        const color = pickColor(isDark, f.tint);
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.angle);
        ctx.globalAlpha = finalAlpha;

        if (f.kind === "crystal") {
          drawCrystalFlake(ctx, f.size, color);
        } else if (f.kind === "sparkle") {
          drawGeminiSparkle(ctx, f.size, color);
        } else {
          drawFrostDot(ctx, f.size, color);
        }

        ctx.restore();
      }
    };

    syncCanvasSize();

    const observer = new ResizeObserver(() => {
      syncCanvasSize();
      if (reducedMotion) {
        renderFrame(0, false);
      }
    });
    observer.observe(host);

    if (reducedMotion) {
      renderFrame(0, false);
      return () => {
        observer.disconnect();
      };
    }

    let frameId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        frameId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      renderFrame(dt, true);
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [reducedMotion, resolvedTheme]);

  return (
    <div ref={overlayRef} className="header-winter-layer" aria-hidden="true">
      {/* Frosted glass edge shimmer + subtle snowdust rim & corner frost crystals */}
      <div className="header-winter-frost-frame">
        <span className="header-winter-corner header-winter-corner--left" />
        <span className="header-winter-corner header-winter-corner--right" />
        <svg
          className="header-winter-edge-crystal header-winter-edge-crystal--tl"
          viewBox="0 0 36 36"
          aria-hidden="true"
          focusable="false"
        >
          <g
            transform="translate(18 18)"
            stroke="currentColor"
            strokeWidth="1.15"
            strokeLinecap="round"
            fill="none"
          >
            <path d="M0-14V14M-12.1-7L12.1 7M-12.1 7L12.1-7" />
            <path d="M-3-10.5L0-7.5L3-10.5M-3 10.5L0 7.5L3 10.5" />
            <path d="M-10.6-2.8L-6.5-3.8L-7.5-7.9M10.6 2.8L6.5 3.8L7.5 7.9" />
            <path d="M-7.5 7.9L-6.5 3.8L-10.6 2.8M7.5-7.9L6.5-3.8L10.6-2.8" />
          </g>
        </svg>
        <svg
          className="header-winter-edge-crystal header-winter-edge-crystal--tr"
          viewBox="0 0 36 36"
          aria-hidden="true"
          focusable="false"
        >
          <g
            transform="translate(18 18)"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
            fill="none"
          >
            <path d="M0-14V14M-12.1-7L12.1 7M-12.1 7L12.1-7" />
            <path d="M-3-10.5L0-7.5L3-10.5M-3 10.5L0 7.5L3 10.5" />
            <path d="M-10.6-2.8L-6.5-3.8L-7.5-7.9M10.6 2.8L6.5 3.8L7.5 7.9" />
            <path d="M-7.5 7.9L-6.5 3.8L-10.6 2.8M7.5-7.9L6.5-3.8L10.6-2.8" />
          </g>
        </svg>
        <svg
          className="header-winter-edge-sparkle header-winter-edge-sparkle--left"
          viewBox="0 0 20 20"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M10 1 Q11.8 8.2 19 10 Q11.8 11.8 10 19 Q8.2 11.8 1 10 Q8.2 8.2 10 1 Z"
            fill="currentColor"
          />
        </svg>
        <svg
          className="header-winter-edge-sparkle header-winter-edge-sparkle--right"
          viewBox="0 0 20 20"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M10 1 Q11.8 8.2 19 10 Q11.8 11.8 10 19 Q8.2 11.8 1 10 Q8.2 8.2 10 1 Z"
            fill="currentColor"
          />
        </svg>
      </div>

      {/* Downward snow overhang + short-distance falling snowflakes from the glass edge */}
      <canvas ref={canvasRef} className="header-winter-canvas" />
    </div>
  );
}

export function HeaderWinterToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  const label = enabled ? "关闭冬季飘雪效果" : "开启冬季飘雪效果";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={`header-winter-toggle${enabled ? " is-active" : ""}`}
          aria-label={label}
          aria-pressed={enabled}
          onClick={onToggle}
        >
          <Snowflake aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {enabled ? "冬季飘雪：已开启（点击关闭）" : "冬季飘雪：已关闭（点击开启）"}
      </TooltipContent>
    </Tooltip>
  );
}
