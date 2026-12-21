# Vue3 + TS 工程化脚手架速查

## 工具链与代码规范分层速查

| 工具 / 文件 | 职责 | 避坑点 |
| :--- | :--- | :--- |
| `Vite` vs `vue-tsc` | Vite 靠 esbuild 转译（**不做类型检查**）；`vue-tsc --noEmit` 做全量 SFC 类型检查 | 原生 `tsc` 不认识 `.vue` 文件；`@` 别名须同时配 `tsconfig.json` 与 `vite.config.*` |
| `.editorconfig` | 统一编码/换行/缩进（`utf-8` / `lf` / `indent_size = 2` / `max_line_length = 100`） | 编辑器基础行为 |
| `.prettierrc` | 统一代码格式（引号、分号、折行） | 用 `eslint-config-prettier` 关冲突规则，与 ESLint 分开跑更快 |
| `ESLint` | 代码质量与语法错误检查 | `eslint . --cache` 加速 |
| `Husky + lint-staged + Commitlint` | 本地 `git commit` 前仅检查暂存区 + 校验提交信息规范 | `--no-verify` 可绕过，必须配 CI 做云端兜底 |
| `src/types/` | 纯类型定义目录（`common/`、`api/`、`router/`、`store/`） | **禁止放运行时 `const` 常量**；大型项目可用 `declare namespace Api` 全局免导入 |
| Vitest 单元测试 | Pinia 实例必须放在 `store/index.ts`，不要写在 `main.ts` | Node 测试环境无 DOM，`import main.ts` 执行 `mount('#app')` 会直接报错 |

## 中后台单向依赖边界

| 层次 | 依赖方向 | 规则 |
| :--- | :--- | :--- |
| 页面与请求 | `view → api → request` | 页面禁止拼微服务 URL，禁止直接读嵌套后端字段（在 `api` 层归一化并挂 `_raw`） |
| 路由与菜单 | `router → layout → view` | 菜单 `routeName` 对齐路由 `name`，`value` 对齐 `meta.menuValue` |
| 状态持久化 | `store → sessionStorage / localStorage` | `user` 存 `sessionStorage`，`theme` 存 `localStorage` 并同步 `html[theme-mode]` |

## 一键安装与核心配置模板

```bash
# 1. 安装类型检查、规范与 Git 钩子工具链
npm install -D typescript vue-tsc eslint prettier @eslint/js typescript-eslint eslint-plugin-vue globals eslint-config-prettier
npm install -D husky lint-staged @commitlint/cli @commitlint/config-conventional
npm run prepare
```

```json
// 2. package.json 关键脚本与 lint-staged
{
  "scripts": {
    "type-check": "vue-tsc --noEmit",
    "lint:eslint": "eslint . --cache",
    "lint:prettier": "prettier --check .",
    "lint:staged": "lint-staged",
    "prepare": "husky install"
  },
  "lint-staged": {
    "*.{ts,tsx,vue,js,jsx}": ["eslint --fix", "prettier --write"]
  }
}
```

```ts
// 3. Vite 多微服务动态代理 + Mock 切换模板
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const useMock = env.VITE_USE_MOCK === "true";
  const stripPrefix = env.VITE_PROXY_STRIP_PREFIX !== "false";
  const services = { sy: 8081, rs: 8082, ta: 8083 };

  const proxy = useMock
    ? undefined
    : Object.fromEntries(
        Object.entries(services).map(([prefix, port]) => [
          `/${prefix}`,
          {
            target: `${env.VITE_PROXY_TARGET}:${port}`,
            changeOrigin: true,
            rewrite: stripPrefix ? (p: string) => p.replace(new RegExp(`^/${prefix}`), "") : undefined,
          },
        ]),
      );

  return { server: { proxy } };
});
```

```ts
// 4. Axios 响应拦截器（兼容无信封裸接口 + 统一成功码）
axios.interceptors.response.use(
  (res) => {
    const result = res.data;
    if ((res.config as { raw?: boolean }).raw) return result;
    if (result.code === 0 || result.code === 200) return result;
    return Promise.reject(result);
  },
  (err) => Promise.reject(err), // 必须 reject，否则错误被吞成 resolved undefined
);
```
