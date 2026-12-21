# Gin 路由、传参绑定与中间件速查

## URL 结构速查

```text
https://api.example.com:8080/users/1?name=张三&age=25#section
scheme       host       port  path        query       fragment
```

## Gin 传参方式速查表

| 传参方式 | 请求位置 | Gin 写法 | 备注 |
| :--- | :--- | :--- | :--- |
| 路径参数 | `/users/:id` | `c.Param("id")` | `:` 定义单段 |
| 通配参数 | `/files/*path` | `c.Param("path")` | `*` 匹配剩余路径 |
| 查询参数 | `/search?k=v` | `c.Query("k")` / `c.DefaultQuery("k", "def")` / `c.QueryArray("k")` | URL Query |
| 表单参数 | POST Body | `c.PostForm("k")` / `c.DefaultPostForm` / `c.PostFormArray` | `urlencoded` / `multipart` |
| 上传文件 | `multipart` | `c.FormFile("f")` / `c.MultipartForm()` | 文件读取 |
| JSON Body | Body | `c.ShouldBindJSON(&req)` | 最常用，配合 `binding` 标签校验 |
| 自动绑定 | Body / Query | `c.ShouldBind(&req)` | 按 `Content-Type` 自动选择 |
| 路径→结构体 | `/users/:id` | `c.ShouldBindUri(&req)` | 字段加 `uri:"id"` 标签 |
| Header / Cookie | 请求头 | `c.GetHeader("Authorization")` / `c.Cookie("k")` | 鉴权与会话 |

## Go 路由框架横向对照

| 对比点 | `gin` | `echo` | `chi` | 标准库 `1.22+` |
| :--- | :--- | :--- | :--- | :--- |
| 路径参数语法 | `:id` | `:id` | `{id}` | `{id}` |
| 取路径参数 | `c.Param` | `c.Param` | `chi.URLParam` | `r.PathValue` |
| 取查询参数 | `c.Query` | `c.QueryParam` | `r.URL.Query()` | `r.URL.Query()` |
| JSON 绑定 | `c.ShouldBindJSON` | `c.Bind` | 手动 `json.Decode` | 手动 `json.Decode` |
| 路由分组 | `r.Group` | `e.Group` | `r.Route` | 手动拼接 |

## 中间件洋葱模型图解

```svg
<svg viewBox="0 0 700 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Gin 中间件洋葱模型执行顺序">
  <style>
    .t { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--foreground); }
    .sub { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--muted-foreground); font-size: 12px; }
    .ring1 { fill: var(--secondary); stroke: var(--border); stroke-width: 1.6; rx: 16; }
    .ring2 { fill: var(--card); stroke: var(--border); stroke-width: 1.6; rx: 12; }
    .core { fill: var(--accent); stroke: var(--primary); stroke-width: 2; rx: 10; }
    .go { stroke: var(--primary); stroke-width: 2.2; fill: none; }
    .back { stroke: var(--muted-foreground); stroke-width: 2; stroke-dasharray: 6 4; fill: none; }
  </style>
  <defs>
    <marker id="ah-go" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
      <path d="M0,0 L8,4 L0,8 Z" fill="var(--primary)" />
    </marker>
    <marker id="ah-bk" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
      <path d="M0,0 L8,4 L0,8 Z" fill="var(--muted-foreground)" />
    </marker>
  </defs>

  <rect x="90" y="14" width="520" height="192" class="ring1" />
  <text x="350" y="37" text-anchor="middle" class="t" font-size="13.5" font-weight="650">Logger 中间件（前置记 start → c.Next() → 后置打印耗时）</text>

  <rect x="165" y="50" width="370" height="136" class="ring2" />
  <text x="350" y="73" text-anchor="middle" class="t" font-size="13.5" font-weight="650">Auth 中间件（验 JWT → 失败直接 c.Abort()）</text>

  <rect x="245" y="92" width="210" height="72" class="core" />
  <text x="350" y="123" text-anchor="middle" class="t" font-size="14.5" font-weight="700">Handler 业务处理</text>
  <text x="350" y="146" text-anchor="middle" class="sub">ShouldBindJSON → Service</text>

  <!-- Request arrow -->
  <line x1="12" y1="112" x2="241" y2="112" class="go" marker-end="url(#ah-go)" />
  <text x="48" y="102" text-anchor="middle" class="t" font-size="12.5" font-weight="600">Request</text>

  <!-- Response arrow -->
  <line x1="455" y1="142" x2="684" y2="142" class="back" marker-end="url(#ah-bk)" />
  <text x="652" y="132" text-anchor="middle" class="t" font-size="12.5" font-weight="600">Response</text>
</svg>
```

## 可直接复制的模板

```go
// 1. DTO 绑定与校验（Handler 层）
type LoginReq struct {
    Username string `json:"username" binding:"required"`
    Password string `json:"password" binding:"required"`
}

func LoginHandler(c *gin.Context) {
    var req LoginReq
    if err := c.ShouldBindJSON(&req); err != nil {
        c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
        return
    }
    // 交给 Service 处理
}

// 2. 洋葱模型中间件（路由匹配后、Handler 前后执行）
func Logger() gin.HandlerFunc {
    return func(c *gin.Context) {
        start := time.Now()          // 前置逻辑
        c.Next()                     // 进入下一个中间件或 Handler
        latency := time.Since(start) // 后置逻辑
        log.Printf("%s %s 耗时: %v", c.Request.Method, c.Request.URL.Path, latency)
    }
}

// 3. 路由工厂与 main.go 分离
func NewRouter() *gin.Engine {
    r := gin.Default()
    r.Use(Logger())
    api := r.Group("/api")
    api.POST("/login", LoginHandler)
    return r
}
```
