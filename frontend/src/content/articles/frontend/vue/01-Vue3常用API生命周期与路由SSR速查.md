# Vue3 常用 API、生命周期与路由 SSR 速查

## 响应式与组合式 API 速查

| 对比 / API | 核心区别与用法 | 避坑点 |
| :--- | :--- | :--- |
| `ref` vs `reactive` | `ref` 兼容原始值与对象/数组（可整体重赋值）；`reactive` 仅对象，嵌套 `ref` 自动解包 | **直接解构或 `...` 展开都会丢失响应性**（改用 `storeToRefs` / `toRefs`） |
| `computed` vs `watch` | `computed` 带缓存算派生值（可写 `get/set` 桥接 `v-model`）；`watch` 执行副作用（不绑定组件上下文） | 监听 getter 写 `watch(() => obj.a, cb, { immediate: true, deep: true })` |
| `defineModel`（3.4+） | 双向绑定语法糖，自动生成 props + `update:name` emit | `const title = defineModel<string>("title", { default: "" })` |
| `v-show` vs `v-if` | `v-show` 保留 DOM 与表单态；`v-if` 销毁重建 | ECharts 容器与高频切换优先用 `v-show` |
| Pinia Setup Store | `ref`=state、`computed`=getters、`function`=actions | `pinia-plugin-persistedstate` 只序列化 `ref/reactive`；跨 Store 调用放 `setup()` 或 action 内，不放模块顶层 |
| Composables | 状态写在函数内每次调用隔离；写在模块顶层变全局单例 | 按需返回 `ref` 与方法 |
| `useSlots()` | 返回 `{ default: fn, ... }` | `Object.keys(slots)` 判断插槽数量 |

## 组件销毁时机与 KeepAlive 避坑

| 触发组件卸载的 6 种时机 | KeepAlive 特殊注意点 |
| :--- | :--- |
| 父组件销毁、`v-if` 变 `false`、`<component :is>` 切换、路由切换、`key` 变化、`app.unmount()` | 被 `<keep-alive>` 包裹时切走**不触发 `onUnmounted`**，定时器/监听需在 **`onDeactivated`** 中清理，切回触发 `onActivated` |

## 路由模式与 SPA / SSR 对照

| 维度 | `hash` 模式 | `history` 模式 |
| :--- | :--- | :--- |
| URL 与原理 | 含 `#`（`location.hash`） | 干净路径（HTML5 History API） |
| 刷新页面 | 仅请求 `/`，**无需服务端配置** | 发完整路径 GET，**Nginx 须配 `try_files $uri $uri/ /index.html;`** |
| 非 setup 跳转 | `useRouter()` 依赖 `inject`，在 `axios.ts` 等普通 JS 中需直接 `import router` 实例 | 同左 |

| 对比 | SPA | SSR（如 Nuxt3） |
| :--- | :--- | :--- |
| 运行位置 | 仅浏览器 | 先在 Node 服务端渲染 HTML，再到浏览器 **Hydrate（水合）** 绑事件与响应式 |
| 高频坑 | 无水合问题 | 服务端**无 `window` / `localStorage`**，Pinia 与 Cookie 需注意双端环境隔离 |

## 常用代码模板

```ts
// 1. Pinia Setup Store + 持久化
export const useUserStore = defineStore("user", () => {
  const token = ref("");
  const isLogin = computed(() => Boolean(token.value));
  function setToken(v: string) { token.value = v; }
  return { token, isLogin, setToken };
}, {
  persist: { storage: sessionStorage, pick: ["token"] },
});

// 2. KeepAlive 下安全清理定时器
let timer: number | undefined;
onActivated(() => { timer = window.setInterval(poll, 5000); });
onDeactivated(() => { clearInterval(timer); });
onUnmounted(() => { clearInterval(timer); });
```
