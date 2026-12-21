# React 组件封装与 CSS 变量主题速查

## 职责边界与文件分工速查

| 层次 / 文件 | 职责 | 边界 |
| :--- | :--- | :--- |
| `src/index.css` | 定义 `:root` / `.dark` 语义颜色变量 + `@theme inline` 映射 Tailwind + 全局 `data-slot` 控件尺寸 | 只管视觉变量，不写业务状态 |
| `src/lib/theme.ts` | 声明 `Theme` 类型、`ThemeContext`、`useTheme` Hook | 纯状态定义与消费入口 |
| `src/components/theme-provider.tsx` | 管理主题状态、同步 `localStorage`、切换 `html.dark` 类与 `theme-color` meta | 唯一操作 DOM 主题类的地方 |
| `src/components/ui/` | 基于 `@base-ui/react` 封装的基础 UI 控件（`cva` + `cn`） | 管复用交互与默认样式，**不写接口请求和登录等业务** |

## 主题切换生效链路

```mermaid
flowchart LR
    ACT["点击切换主题"] --> TP["ThemeProvider (useState + localStorage)"]
    TP -->|"classList.toggle('dark')"| HTML["html.dark"]
    HTML -->|"覆盖 :root 语义变量"| CSS["--background / --foreground / --primary"]
    CSS -->|"@theme inline 映射"| TW["Tailwind v4 (bg-primary / text-foreground)"]
    TW --> UI["全站 UI 组件即时同步变色"]
```

## UI 组件封装 6 步模板

1. 引入底层无样式原语（如 `@base-ui/react/button`） → 2. `cva` 定义基础类 + `variant` + `size` → 3. 解构 props 与默认值 → 4. `cn`（`clsx` + `twMerge`）合并自定义 `className` → 5. `{...props}` 透传原生属性 → 6. 导出组件与变体。

```tsx
// 极简可复用按钮封装骨架（保留原生属性透传与外部 className 扩展）
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva("inline-flex items-center justify-center rounded-md font-medium", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground",
      outline: "border border-border bg-background hover:bg-accent",
    },
    size: {
      default: "h-10 px-4 text-sm",
      sm: "h-8 px-3 text-xs",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
```
