# CSS 常用布局与滚动条速查

## 全屏固定顶栏 + 主体独立滚动示意

```svg
<svg viewBox="0 0 680 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Flex 全屏三段式独立滚动盒模型示意">
  <style>
    .t { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--foreground); }
    .m { font-family: var(--mono); fill: var(--foreground); font-size: 13px; }
    .sub { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--muted-foreground); font-size: 12.5px; }
    .shell { fill: var(--card); stroke: var(--foreground); stroke-width: 1.8; rx: 12; }
    .hdr { fill: var(--accent); stroke: var(--primary); stroke-width: 1.5; rx: 8; }
    .main { fill: var(--secondary); stroke: var(--border); stroke-width: 1.5; rx: 8; }
    .track { fill: var(--border); rx: 3; }
    .thumb { fill: var(--primary); rx: 3; }
  </style>

  <!-- Left: Visual box -->
  <rect x="20" y="16" width="320" height="198" class="shell" />
  <rect x="34" y="30" width="292" height="44" class="hdr" />
  <text x="180" y="57" text-anchor="middle" class="t" font-size="14" font-weight="650">Header（flex-shrink: 0 固定不压缩）</text>

  <rect x="34" y="86" width="292" height="114" class="main" />
  <text x="172" y="128" text-anchor="middle" class="t" font-size="14" font-weight="650">Main 主体区（flex: 1; min-height: 0）</text>
  <text x="172" y="152" text-anchor="middle" class="sub">overflow-y: auto; overflow-x: hidden;</text>
  <text x="172" y="176" text-anchor="middle" class="sub">内容超长仅在此区域竖向滚动</text>
  <!-- Fake scrollbar -->
  <rect x="312" y="96" width="6" height="94" class="track" />
  <rect x="312" y="106" width="6" height="38" class="thumb" />

  <!-- Right: Key properties -->
  <text x="372" y="44" class="t" font-size="15.5" font-weight="650">3 个缺一不可的属性</text>
  <text x="372" y="78" class="m">1. 外层: height: 100vh; overflow: hidden;</text>
  <text x="372" y="100" class="sub">   锁死整页视口高度，禁止整页出现双滚动条</text>
  <text x="372" y="132" class="m">2. 顶栏: flex-shrink: 0;</text>
  <text x="372" y="154" class="sub">   防止内容变多时顶栏被挤压变扁</text>
  <text x="372" y="186" class="m">3. 主体: flex: 1; min-height: 0;</text>
  <text x="372" y="208" class="sub">   Flex 子项默认 min-height: auto，不设 0 会撑破容器</text>
</svg>
```

## 高频布局场景速查表

| 场景 | CSS / Tailwind 写法 | 关键原理 |
| :--- | :--- | :--- |
| **占满视口且仅主体滚动** | 外层 `height: 100vh; display: flex; flex-direction: column;`；主体 `flex: 1; overflow-y: auto; overflow-x: hidden;` | 内容超出只在主体内部竖向滚动，不撑破整页且禁横向滚动条 |
| **垂直水平居中** | `h-full flex items-center justify-center` | 对 `block` / `inline-block` 通用 |
| **输入框内标签不换行** | 外层 `flex flex-row items-center overflow-hidden`；标签/文本加 `shrink-0` | `flex-shrink: 0` 防止元素被挤压换行 |
| **聊天气泡自适应换行** | `max-w-[80%] whitespace-pre-wrap break-words` | `pre-wrap` 保留 `\n` 换行；`break-words` 截断长 URL 防溢出 |
| **12 栏响应式栅格** | `<t-row :gutter="[8, 8]"><t-col :lg="3" :xs="6" /></t-row>` | 按断点自动分栏 |

## `position` 定位参照物速查

| 值 | 是否脱离文档流 | 定位参照物 |
| :--- | :--- | :--- |
| `static`（默认） | 否 | 正常文档流 |
| `relative` | 否 | 元素自身原位置（常作为 `absolute` 的定位父级） |
| `absolute` | 是 | 最近的非 `static` 祖先元素 |
| `fixed` | 是 | 浏览器视口（Viewport） |
| `sticky` | 阈值内否，触发后吸顶 | 最近可滚动祖先的视口阈值 |

## 常用布局代码模板

```css
/* 经典三段式全屏壳子：顶栏固定，中间区独立滚动 */
.page-shell {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.page-header {
  flex-shrink: 0;
}
.page-main {
  flex: 1;
  min-height: 0;      /* Flex 子项可滚动的关键，防止被内容撑高 */
  overflow-y: auto;
  overflow-x: hidden;
}
```
