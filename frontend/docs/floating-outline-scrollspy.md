# 悬浮大纲（TOC）精准跳转、滚动监听与 Chrome 毛玻璃排坑记录

本文记录阅读页右侧悬浮大纲（`FloatingOutlineDock`）在真实浏览器中遇到的两类高频前端坑及最终落地方案，方便后续排查或复用到其他长文页面。

---

## 一、点击大纲跳转后激活项回跳上一节 & 拖滚动条不跟手

### 1. 现象与三大根因

| 现象 | 真正根因 |
| :--- | :--- |
| 点击某标题跳转，滚完后高亮退回**上一个标题** | **CSS 偏移双倍叠加**：`html` 配了 `scroll-padding-top: 96px`，标题又配了 `scroll-margin-top: 104px`。Chrome 执行 `scrollIntoView()` 时会把两者**相加为 `200px`**，标题停在 `top = 200px`，大于滚动监听判定线 `136px`，导致 `heading.top <= offset` 为 `false`，回退成 `index - 1`。 |
| 跨长距离跳转或点**靠底部的章节**时激活项闪烁/错位 | 平滑滚动（`smooth`）耗时长，过程中不断触发 `scroll` 事件覆盖 `active`；靠底部章节到达页面最大滚动高度后无法顶到视口上方判定线。 |
| 仅监听 `wheel` / `touchmove` / `keydown` 解锁时，**拖浏览器滚动条**大纲不动 | 鼠标拖拽原生滚动条**不会触发 `wheel` 事件**，导致点击锁一直未释放。 |

### 2. 最终解决方案（4 步闭环）

```text
用户点击大纲项 index
  ├── 1. 加点击锁 clickLockedRef = true，并立即 setActive(index)
  ├── 2. 精确计算目标 Y = scrollY + heading.top - (headerBottom + 24)，用 window.scrollTo 平滑滚动
  ├── 3. 滚动完成触发 scrollend（或 900ms 兜底定时器）-> 静默解锁（不重跑 update，保住靠底章节激活态）
  └── 4. 下一次任意滚动（滚轮 / 拖滚动条 / 触屏 / 键盘）触发 scroll -> 正常按判定线 headerBottom + 56 实时同步
```

1. **消除 CSS 双倍偏移**（`frontend/src/components/MarkdownArticle.css`）：
   - `html` 已统一设置 `scroll-padding-top: calc(var(--nav-height) + var(--nav-offset) + var(--space-2))`，标题只需保留轻量缓冲 `scroll-margin-top: 12px`。
2. **用 `window.scrollTo` 替代裸 `scrollIntoView`**：
   - 显式算好落点 `headerBottom + 24px`，配合滚动监听阈值 `headerBottom + 56px`（留足 `32px` 容错，规避 Windows 125%/150% DPI 小数像素取整误差）。
3. **`scrollend` 静默解锁 + 手动交互即时抢占**（`frontend/src/components/FloatingOutlineDock.tsx`）：
   - 平滑滚动期间屏蔽 `scroll` 回调，防止高亮倒退；
   - 滚动停稳时通过 `scrollend`（加 `900ms` 定时器兜底）把 `clickLockedRef` 置回 `false`，**不主动覆盖 `active`**；
   - 之后无论用户是**拖滚动条**还是滚轮，都会立刻重新跟随阅读位置。

### 3. 核心实现骨架

```tsx
const clickLockedRef = useRef(false);
const clickLockTimerRef = useRef<number | null>(null);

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

  const onKeyScroll = (e: KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key)) {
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

const handleNavigate = (event: React.MouseEvent<HTMLAnchorElement>, index: number) => {
  event.preventDefault();
  const id = `section-${index}`;
  const target = document.getElementById(id);

  clickLockedRef.current = true;
  if (clickLockTimerRef.current !== null) window.clearTimeout(clickLockTimerRef.current);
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
    window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
  }
};
```

> **React ESLint 提示**：不要在渲染或事件校验里使用 `performance.now()` 判定过期时间（会触发 `react-hooks/purity` 报错），改用布尔 ref + `window.setTimeout` 既干净又纯。

---

## 二、Chrome 下悬浮大纲毛玻璃（`backdrop-filter`）失效透字

### 1. 现象与根因

- **现象**：悬浮卡片背后的正文文字完全清晰无模糊，大纲叠加在正文或代码块上时透明度过高、字迹打架。
- **根因**：Chrome 合成器在**祖先容器存在 `transform`**（例如 `top: 50%; transform: translateY(-50%)`）或子元素动画残留 `scale` 变换层时，容易导致 `backdrop-filter: blur(...)` 采样失效，只剩下半透明纯色底。

### 2. 最终解决方案

1. **去掉父容器 `transform` 居中**（`frontend/src/components/FloatingOutlineDock.css`）：
   ```css
   .outline-dino-dock {
     position: fixed;
     right: 0;
     top: 0;
     bottom: 0;
     margin-block: auto;
     height: fit-content;
   }
   ```
2. **挂载到 `document.body`**：使用 `createPortal(..., document.body)` 隔离任何页面布局容器的 `overflow` / `isolation` / `filter` 影响。
3. **去掉弹出动画中的 `scale`**：仅做 `opacity` + 轻量 `x` 过渡（落地时 `x: 0`，不残留变换层），并把毛玻璃底色提高到 `color-mix(in srgb, var(--card) 86%, transparent)`（暗色 `88%`）配合 `backdrop-filter: blur(20px) saturate(150%)`。

---

## 涉及文件

- `frontend/src/components/FloatingOutlineDock.tsx`
- `frontend/src/components/FloatingOutlineDock.css`
- `frontend/src/components/MarkdownArticle.css`
