import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Pin, PinOff } from "lucide-react";
import type { Article } from "@/data/articles";
import "./FloatingOutlineDock.css";

function ZoraDinoHeadSvg({ active }: { active: boolean }) {
  const gradientId = useId();
  const reducedMotion = useReducedMotion();

  return (
    <motion.svg
      className="dino-bookmark-svg"
      viewBox="0 0 36 30"
      fill="none"
      aria-hidden="true"
      animate={reducedMotion ? undefined : { x: active ? -1.5 : 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="33"
          y1="26"
          x2="6"
          y2="4"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="0.52" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <g
        stroke={`url(#${gradientId})`}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Minimal triangle crest echoing Zora's logo */}
        <path d="M 24.5 6.4 L 30.2 2.4 L 29.4 8.2 Z" />
        {/* Line-art dinosaur head peeking out from the right edge */}
        <path d="M 34 10.2 C 30.2 8.2 24.5 7.4 18.2 7.8 C 11.4 8.2 6.4 11.2 6.4 15.8 C 6.4 19.6 9.8 22.1 15.8 22.1 L 23.2 22.1 C 26.2 22.1 28.2 24.4 29.6 27.2" />
        {/* Pill-shaped eye echoing Zora's logo */}
        <rect x="14.6" y="11.4" width="3.6" height="5.6" rx="1.8" />
        {/* Subtle gentle smile */}
        <path d="M 8.4 18.4 Q 11 19.6 13.4 18.8" strokeWidth="1.45" />
      </g>
    </motion.svg>
  );
}

export function FloatingOutlineDock({ article }: { article: Article }) {
  const reducedMotion = useReducedMotion();
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);

  const dockRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const clickLockedRef = useRef(false);
  const clickLockTimerRef = useRef<number | null>(null);

  const sections = article.sections;
  const isOpen = hovered || pinned;

  // Track active heading on scroll
  useEffect(() => {
    if (!sections.length) return;
    let frame = 0;
    const unlock = () => {
      clickLockedRef.current = false;
      if (clickLockTimerRef.current !== null) {
        window.clearTimeout(clickLockTimerRef.current);
        clickLockTimerRef.current = null;
      }
    };
    const onKeyScroll = (event: KeyboardEvent) => {
      if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) {
        unlock();
      }
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (clickLockedRef.current) return;
        const header = document.querySelector(".site-header");
        const offset = (header ? header.getBoundingClientRect().bottom : 72) + 56;
        let current = 0;
        sections.forEach((_, index) => {
          const heading = document.getElementById(`section-${index}`);
          if (heading && heading.getBoundingClientRect().top <= offset) {
            current = index;
          }
        });
        if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) {
          current = sections.length - 1;
        }
        setActive(current);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("scrollend", unlock, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("wheel", unlock, { passive: true });
    window.addEventListener("touchmove", unlock, { passive: true });
    window.addEventListener("keydown", onKeyScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("scrollend", unlock);
      window.removeEventListener("resize", update);
      window.removeEventListener("wheel", unlock);
      window.removeEventListener("touchmove", unlock);
      window.removeEventListener("keydown", onKeyScroll);
    };
  }, [sections]);

  // Keep active heading visible inside scrollable outline card
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const currentEl = listRef.current.querySelector<HTMLElement>('[aria-current="location"]');
    currentEl?.scrollIntoView({ block: "nearest" });
  }, [active, isOpen]);

  // Escape key & outside tap (narrow viewport) to close
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setHovered(false);
        setPinned(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!pinned || window.innerWidth > 900) return;
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setPinned(false);
        setHovered(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [pinned]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      if (clickLockTimerRef.current !== null) window.clearTimeout(clickLockTimerRef.current);
    };
  }, []);

  if (!sections.length) return null;

  const minimumLevel = Math.min(...sections.map((section) => section.level ?? 2));
  const progressRatio = sections.length > 1 ? active / (sections.length - 1) : 1;

  const handleMouseEnter = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setHovered(true);
  };

  const handleMouseLeave = () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      closeTimerRef.current = null;
    }, 180);
  };

  const handleNavigate = (event: React.MouseEvent<HTMLAnchorElement>, index: number) => {
    event.preventDefault();
    const id = `section-${index}`;
    const target = document.getElementById(id);
    clickLockedRef.current = true;
    if (clickLockTimerRef.current !== null) {
      window.clearTimeout(clickLockTimerRef.current);
    }
    // Release lock once smooth scroll finishes (or via scrollend) without overwriting the clicked item
    clickLockTimerRef.current = window.setTimeout(() => {
      clickLockedRef.current = false;
      clickLockTimerRef.current = null;
    }, 900);
    setActive(index);
    window.history.replaceState(null, "", `#${id}`);
    if (target) {
      const header = document.querySelector(".site-header");
      const headerBottom = header ? header.getBoundingClientRect().bottom : 72;
      const top = Math.max(0, window.scrollY + target.getBoundingClientRect().top - (headerBottom + 24));
      window.scrollTo({
        top,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }
    if (window.innerWidth <= 900) {
      setPinned(false);
      setHovered(false);
    }
  };

  return createPortal(
    <aside
      ref={dockRef}
      className={`outline-dino-dock${isOpen ? " is-open" : ""}${pinned ? " is-pinned" : ""}`}
      aria-label="文章大纲悬浮书签"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <AnimatePresence>
        {isOpen && (
          <motion.nav
            className="outline-dino-card"
            aria-label="文章大纲"
            initial={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 0, x: 10 }
            }
            animate={{ opacity: 1, x: 0 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: 8 }
            }
            transition={{
              duration: reducedMotion ? 0 : 0.18,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <div className="outline-dino-card-header">
              <div className="outline-dino-card-title">
                <span>本页大纲</span>
                <span className="outline-dino-count">
                  {active + 1}/{sections.length}
                </span>
              </div>
              <button
                type="button"
                className={`outline-dino-pin${pinned ? " active" : ""}`}
                aria-label={pinned ? "取消固定" : "固定大纲卡片"}
                title={pinned ? "取消固定" : "固定卡片"}
                onClick={() => setPinned((prev) => !prev)}
              >
                {pinned ? <PinOff size={13} /> : <Pin size={13} />}
              </button>
            </div>

            <div ref={listRef} className="outline-dino-list">
              {sections.map((section, index) => {
                const depth = Math.max(0, (section.level ?? 2) - minimumLevel);
                const isCurrent = active === index;
                return (
                  <a
                    key={`${index}-${section.heading}`}
                    href={`#section-${index}`}
                    className={`outline-dino-item${depth > 0 ? " is-sub" : ""}`}
                    aria-current={isCurrent ? "location" : undefined}
                    style={{ paddingInlineStart: 12 + depth * 12 }}
                    onClick={(event) => handleNavigate(event, index)}
                  >
                    {isCurrent && (
                      <motion.span
                        layoutId="outline-dino-active-bar"
                        className="outline-dino-active-bar"
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                        }
                      />
                    )}
                    <span className="outline-dino-item-text">{section.heading}</span>
                  </a>
                );
              })}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      <button
        type="button"
        className="outline-dino-tab"
        aria-expanded={isOpen}
        aria-label={pinned ? "取消固定本页大纲" : "展开或固定本页大纲"}
        title={pinned ? "已固定大纲（点击收起）" : "悬停查看大纲，点击固定"}
        onClick={() => {
          setPinned((prev) => {
            const next = !prev;
            if (!next) setHovered(false);
            return next;
          });
        }}
      >
        <span className="outline-dino-progress" aria-hidden="true">
          <span
            className="outline-dino-progress-fill"
            style={{ transform: `scaleY(${Math.max(0.14, progressRatio)})` }}
          />
        </span>
        <ZoraDinoHeadSvg active={isOpen} />
      </button>
    </aside>,
    document.body,
  );
}
