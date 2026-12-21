# Vue3 与 Vue2 渲染机制核心速查

## Vue 2 vs Vue 3 渲染全维度对照

| 维度 | Vue 2 | Vue 3 |
| :--- | :--- | :--- |
| 编译器阶段 | `parse` → `optimize`（标静态节点） → `generate` | `parse` → `transform`（静态提升、`patchFlag`、Block Tree） → `generate` |
| 响应式拦截 | `Object.defineProperty` + 重写数组方法 | `Proxy` + `ref` |
| 渲染驱动单元 | 渲染 `Watcher`（`updateComponent`） | `ReactiveEffect`（`componentUpdateFn`） |
| 依赖收集 / 派发 | `Dep.depend()` / `Dep.notify()` | `track()` / `trigger()` |
| 异步调度队列 | Watcher 队列 + `$nextTick` | `effect.scheduler = () => queueJob(job)` → 微任务 `flushJobs()` + `nextTick` |
| 平台架构 | 渲染与 DOM 耦合较深 | 三层分离：`compiler-core` / `runtime-core` / `runtime-dom`（注入 `nodeOps` & `patchProp`） |
| 节点与 Diff | 双端比较 | 新增 `Fragment`/`Teleport`/`Suspense`；keyed children 用**最长递增子序列**减少 DOM 移动 |

## Vue 3 响应式与渲染闭环

```mermaid
flowchart LR
    SFC[".vue 模板 (构建期预编译)"] -->|"render 函数"| EFF["setupRenderEffect (ReactiveEffect)"]
    EFF --> RUN["componentUpdateFn -> render()"]
    RUN -->|"读取响应式属性 track()"| VN["生成 VNode 子树"]
    VN -->|"首次 patch(null, n2) / 更新 patch(n1, n2)"| DOM["增量更新真实 DOM"]
    DATA["修改 ref / reactive"] -->|"trigger()"| SCH["queueJob 去重入队"]
    SCH -->|"微任务 flushJobs()"| RUN
```

| 阶段 | 调用步骤 | 干了什么 |
| :--- | :--- | :--- |
| 1. 挂载组装 | `setupRenderEffect` → `instance.update()` | 创建 `ReactiveEffect` 并绑定异步 `scheduler` |
| 2. 收集依赖 | `effect.run()` → `componentUpdateFn()` → `renderComponentRoot()` → `instance.render.call(proxy)` | 设置 `activeEffect`，执行 `render` 读取响应式属性触发 `track()` 生成 VNode |
| 3. 首次挂载 | `patch(null, subTree)` | 旧树为 `null`，按节点类型创建真实 DOM |
| 4. 数据变更 | 修改响应式数据 → `trigger()` → `queueJob(update)` → 微任务 `flushJobs()` | 同一 tick 多次改动去重合并，只跑一次更新 |
| 5. 差异更新 | `patch(prevTree, nextTree)` | 借助 `patchFlag` 缩小比对范围，增量更新 DOM |

## 3 个高频认知纠偏

| 常见误解 | 真实机制 |
| :--- | :--- |
| 浏览器在运行时编译 `.vue` 模板 | `.vue` 文件在构建时已由 `@vitejs/plugin-vue` / `vue-loader` 预编译成 `render` 函数（仅 runtime+compiler 传字符串 `template` 才运行时编译） |
| 首次渲染不走 `patch` | 首次渲染也走 `patch(null, subTree)`，只是 `n1 === null` 直接创建挂载而非 Diff |
| 有了 `patchFlag` 更新就不执行 `render` | `render` 仍会重新生成新 VNode，`patchFlag` 是在 `patch` 比对阶段跳过静态属性与节点 |
