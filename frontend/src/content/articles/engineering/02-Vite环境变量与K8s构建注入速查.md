# Vite 环境变量与 K8s 构建注入速查

## Vite `.env` 加载优先级（后者覆盖前者）

| 优先级 | 文件 | 说明 |
| :--- | :--- | :--- |
| 1（最低） | `.env` | 所有环境公共默认值（如微服务前缀 `/sy`、`/rs`） |
| 2 | `.env.<mode>`（如 `.env.production` / `.env.test`） | 指定模式配置（`.env.test` 显式关 Mock：`VITE_USE_MOCK=false`） |
| 3（最高） | `.env.<mode>.local`（如 `.env.production.local`） | 本地或 CI 临时注入，**不提交 Git，不破坏仓库原配置** |

## 前端环境变量安全与 CI 避坑表

| 规则 / 坑点 | 原因与正确做法 |
| :--- | :--- |
| **`VITE_*` 是构建期静态替换** | `npm run build` 时直接内联进浏览器 JS 产物；容器启动后再注入环境变量无效 |
| **绝不用 `VITE_*` 存密码/密钥** | K8s `ConfigMap` / `Secret` 只要参与前端 build 最终都会暴露在 JS bundle 里；鉴权必须走后端 `POST /auth/login` + Token / `HttpOnly` Cookie |
| **CI 禁覆盖 `.env.production`** | `kubectl get cm > .env.production` 会抹掉仓库里的 `VITE_USE_MOCK=false`，导致回退继承 `.env` 的 `true`；应输出到 **`.env.production.local`** |
| **多微服务统一相对前缀** | 代码统一发 `/sy/...`、`/rs/...`；开发走 Vite `proxy`，生产走 Nginx / Ingress 转发 |

## CI 从 K8s ConfigMap 安全注入模板

```bash
# 输出到 .env.production.local（保留仓库 .env.production 里的基础配置不被覆盖）
kubectl get cm frontend-config -n <namespace> \
  -o go-template='{{range $k,$v := .data}}{{$k}}={{$v}}{{"\n"}}{{end}}' \
  > .env.production.local

npm run build
```
