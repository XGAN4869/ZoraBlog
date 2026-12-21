# Go 三层架构、配置与 JWT 认证速查

## 后端三层架构职责速查

| 大分层 | 细分层 | 核心职责 | 禁忌 |
| :--- | :--- | :--- | :--- |
| **Handler（接入层）** | 路由 / 中间件 / Handler / 绑定 / 校验 | 路由分发、鉴权/日志中间件、`ShouldBindJSON`、`validator`、组装 HTTP 响应 | 不写业务流程与 SQL |
| **Service（业务层）** | 业务编排 | 业务校验、多 Repository 组合、密码核验、签发 JWT | 不直接碰 HTTP Context |
| **Repository（数据层）** | DAO / 存储层 | 纯粹读写 MySQL / Redis | 不夹杂业务判断 |

## 环境变量与 `config.go` 规范

| 环节 | 做法 |
| :--- | :--- |
| 外部注入 | Docker Compose `environment:` / PowerShell `$env:PORT="8080"` / K8s Env |
| 唯一读取入口 | **`config.Load()` 是项目唯一调用 `os.Getenv` 的地方** |
| 校验与分发 | 启动时一次性读取 + 填默认值 + 校验必填，产出只读 `Config` 传给 `db` / `server` |

## 主流登录认证方式对照

| 认证方式 | 机制 | 典型场景 |
| :--- | :--- | :--- |
| `Session + Cookie` | 服务端存 Session，浏览器自动带 Cookie | 传统同域 Web |
| `JWT (Token)` | 无状态签名令牌 `header.payload.signature` | 前后端分离主流 |
| `OAuth2 / OIDC` | 第三方授权登录 | GitHub / 微信登录 |
| `Basic Auth` / `API Key` / `SSO` | Base64 凭据 / 服务密钥 / 企业单点 | 内部工具 / 服务间调用 / 企业系统 |

## JWT 签发与配置模板

JWT 编码链路：`Header → JSON → Base64URL` + `.` + `Claims → JSON → Base64URL` → 用 `secretKey` 签名 → `header.payload.signature`。

```go
// 1. Claims 定义（自定义字段加小写 json tag，避免导出为大写 UserID）
type Claims struct {
    UserID uint `json:"user_id"`
    jwt.RegisteredClaims
}

// 2. 集中式 Config 加载
type Config struct {
    Environment string
    Port        string
    DatabaseDSN string
}

func Load() Config {
    port := os.Getenv("PORT")
    if port == "" {
        port = "8080"
    }
    return Config{
        Environment: os.Getenv("APP_ENV"),
        Port:        port,
        DatabaseDSN: os.Getenv("DATABASE_DSN"),
    }
}
```
