import { useEffect, useId, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { Code2, Eye, Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { CodeBlock } from "@/components/CodeBlock";

const MIN_SCALE = 0.5;
const MAX_SCALE = 3.5;
const STEP = 0.25;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function sanitizeSvg(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}

function InteractiveCanvas({
  html,
  badge,
  sourceCode,
  sourceLanguage,
  isInlineSvg,
}: {
  html: string;
  badge: string;
  sourceCode: string;
  sourceLanguage: string;
  isInlineSvg?: boolean;
}) {
  const [showSource, setShowSource] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0, startX: 0, startY: 0 });

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen]);

  const zoomBy = (delta: number) => {
    setScale((prev) => clamp(Number((prev + delta).toFixed(2)), MIN_SCALE, MAX_SCALE));
  };

  const resetView = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    dragOrigin.current = {
      x: offset.x,
      y: offset.y,
      startX: event.clientX,
      startY: event.clientY,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setOffset({
      x: dragOrigin.current.x + (event.clientX - dragOrigin.current.startX),
      y: dragOrigin.current.y + (event.clientY - dragOrigin.current.startY),
    });
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
  };

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!fullscreen && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoomBy(event.deltaY < 0 ? STEP : -STEP);
  };

  const onDoubleClick = () => {
    if (scale === 1 && offset.x === 0 && offset.y === 0) {
      setScale(1.6);
    } else {
      resetView();
    }
  };

  const toolbar = (
    <div className="diagram-toolbar">
      <span className="diagram-badge">{badge}</span>
      <div className="diagram-controls">
        {!showSource && (
          <>
            <button
              type="button"
              className="diagram-toggle"
              onClick={() => zoomBy(-STEP)}
              disabled={scale <= MIN_SCALE}
              aria-label="缩小"
              title="缩小"
            >
              <ZoomOut size={14} />
            </button>
            <span className="diagram-scale" title="可拖拽移动，Ctrl+滚轮或双击缩放">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              className="diagram-toggle"
              onClick={() => zoomBy(STEP)}
              disabled={scale >= MAX_SCALE}
              aria-label="放大"
              title="放大"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              className="diagram-toggle"
              onClick={resetView}
              aria-label="复位视图"
              title="复位视图"
            >
              <RotateCcw size={13} />
            </button>
            <button
              type="button"
              className="diagram-toggle"
              onClick={() => {
                setFullscreen((v) => !v);
                setOffset({ x: 0, y: 0 });
                setScale((prev) => (!fullscreen && prev < 1.25 ? 1.25 : 1));
              }}
              aria-label={fullscreen ? "退出全屏" : "全屏放大查看"}
              title={fullscreen ? "退出全屏 (Esc)" : "全屏放大查看"}
            >
              {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </>
        )}
        <button
          type="button"
          className="diagram-toggle"
          onClick={() => {
            setFullscreen(false);
            setShowSource((v) => !v);
          }}
          aria-label={showSource ? "查看图示" : "查看源码"}
        >
          {showSource ? <Eye size={14} /> : <Code2 size={14} />}
          <span>{showSource ? "图示" : "源码"}</span>
        </button>
      </div>
    </div>
  );

  const stage = (
    <div
      className={`diagram-viewport${dragging ? " is-dragging" : ""}${fullscreen ? " is-fullscreen" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onDoubleClick={onDoubleClick}
      title="按住拖拽平移 · 双击或 Ctrl+滚轮缩放"
    >
      <div
        className={`diagram-stage${isInlineSvg ? " diagram-svg-canvas" : ""}`}
        style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})` }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );

  if (fullscreen) {
    return (
      <>
        <figure className="diagram-card">
          {toolbar}
          <div className="diagram-placeholder">正在全屏查看图示…</div>
        </figure>
        <div
          className="diagram-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={badge}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setFullscreen(false);
              resetView();
            }
          }}
        >
          <div className="diagram-modal-content">
            {toolbar}
            {stage}
            <div className="diagram-hint">提示：按住鼠标左键拖拽移动，直接滚轮缩放，双击复位，按 Esc 关闭</div>
          </div>
        </div>
      </>
    );
  }

  return (
    <figure className="diagram-card">
      {toolbar}
      {showSource ? <CodeBlock code={sourceCode} language={sourceLanguage} /> : stage}
    </figure>
  );
}

function MermaidDiagram({ code }: { code: string }) {
  const { resolvedTheme } = useTheme();
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const isDark = resolvedTheme === "dark";

    import("mermaid")
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          fontFamily: '"PingFang SC", "Noto Sans SC", "Segoe UI Variable Text", sans-serif',
          flowchart: { curve: "basis", padding: 14, nodeSpacing: 36, rankSpacing: 44 },
          sequence: { mirrorActors: false, actorMargin: 42, messageMargin: 32 },
          themeVariables: isDark
            ? {
                darkMode: true,
                background: "#17191c",
                primaryColor: "#232832",
                primaryTextColor: "#f2f4f7",
                primaryBorderColor: "#546072",
                secondaryColor: "#2c241e",
                secondaryTextColor: "#f6d7bf",
                secondaryBorderColor: "#eea06a",
                tertiaryColor: "#1d222b",
                tertiaryTextColor: "#e2e6ec",
                tertiaryBorderColor: "#3e4654",
                lineColor: "#9aa6b8",
                textColor: "#f2f4f7",
                mainBkg: "#232832",
                nodeBorder: "#546072",
                clusterBkg: "#1a1e25",
                clusterBorder: "#3b4352",
                edgeLabelBackground: "#17191c",
                actorBkg: "#232832",
                actorBorder: "#546072",
                actorTextColor: "#f2f4f7",
                signalColor: "#9aa6b8",
                signalTextColor: "#f2f4f7",
                noteBkgColor: "#2c241e",
                noteBorderColor: "#eea06a",
                noteTextColor: "#f6d7bf",
                fontSize: "15px",
              }
            : {
                darkMode: false,
                background: "#ffffff",
                primaryColor: "#f4f7fb",
                primaryTextColor: "#181c22",
                primaryBorderColor: "#9aa8bc",
                secondaryColor: "#fff4ec",
                secondaryTextColor: "#7a2f06",
                secondaryBorderColor: "#bf4b0b",
                tertiaryColor: "#f8fafc",
                tertiaryTextColor: "#181c22",
                tertiaryBorderColor: "#cbd5e1",
                lineColor: "#526075",
                textColor: "#181c22",
                mainBkg: "#f4f7fb",
                nodeBorder: "#9aa8bc",
                clusterBkg: "#f9fbfd",
                clusterBorder: "#d5dde8",
                edgeLabelBackground: "#ffffff",
                actorBkg: "#f4f7fb",
                actorBorder: "#9aa8bc",
                actorTextColor: "#181c22",
                signalColor: "#526075",
                signalTextColor: "#181c22",
                noteBkgColor: "#fff4ec",
                noteBorderColor: "#bf4b0b",
                noteTextColor: "#7a2f06",
                fontSize: "15px",
              },
        });
        const renderId = `mmd-${rawId}-${isDark ? "d" : "l"}-${Date.now()}`;
        const { svg: rendered } = await mermaid.render(renderId, code);
        if (active) {
          setSvg(rendered);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Mermaid render failed");
      });

    return () => {
      active = false;
    };
  }, [code, rawId, resolvedTheme]);

  if (error) return <CodeBlock code={code} language="mermaid" />;

  return (
    <InteractiveCanvas
      html={svg}
      badge="Mermaid 图示"
      sourceCode={code}
      sourceLanguage="mermaid"
    />
  );
}

function SvgDiagram({ code }: { code: string }) {
  return (
    <InteractiveCanvas
      html={sanitizeSvg(code)}
      badge="SVG 图解"
      sourceCode={code}
      sourceLanguage="xml"
      isInlineSvg
    />
  );
}

export function DiagramBlock({ code, language }: { code: string; language: "mermaid" | "svg" }) {
  return language === "mermaid" ? <MermaidDiagram code={code} /> : <SvgDiagram code={code} />;
}
