# Go 语法、接口与并发速查

## 导出、内存分配与基础类型速查

| 语法 / 规则 | 作用 | 注意点 |
| :--- | :--- | :--- |
| 首字母大写 / 小写 | 跨包导出（Public） / 包内私有（Private） | Struct 字段导出同样看首字母大写；局部变量只看作用域 |
| `json:"user_id"` / `json:"-"` | 控制 JSON 序列化键名 / 忽略字段 | 不改变包访问权限 |
| `make(T, ...)` | 初始化 `slice` / `map` / `channel` | **返回类型值本身**（非指针） |
| `new(T)` | 分配零值内存 | **返回 `*T` 指针** |
| `map` 零值 | 零值为 `nil`，可读不可直接写 | 写入前必须先 `make(map[K]V)` |
| `string` vs `[]byte` | 文本表示 vs 字节序列 | 网络传输、文件读写、加解密用 `[]byte` |
| `interface` 内部结构 | `动态类型 (type)` + `动态值 (value)` | 隐式实现（Duck Typing），无需 `implements` |
| `sync.RWMutex` | 保护多 goroutine 共享 `map` | 写用 `Lock()`，只读用 `RLock()`，配 `defer Unlock()` |

## 常用 Go 工具链命令

| 命令 | 作用 | 说明 |
| :--- | :--- | :--- |
| `go run .` | 编译并直接运行当前包 | 开发调试 |
| `go build` | 编译（源码 → `.a`）并链接为独立可执行文件 | 产物无外部运行时依赖 |
| `go mod tidy` / `go get` | 整理依赖 / 安装包 | 依赖共享缓存于 `GOPATH\pkg\mod` |

## 常用代码模板

```go
// 1. Struct、指针自动解引用、Map 读写与惯用构造函数
type User struct {
    ID       uint   `json:"user_id"`
    Username string `json:"username"`
    Password string `json:"-"` // 序列化时忽略
}

type userStore struct {
    mu     sync.RWMutex
    nextID uint
    byID   map[uint]*User
}

func newUserStore() *userStore {
    return &userStore{
        nextID: 1,
        byID:   make(map[uint]*User),
    }
}

// 指针接收者 + 读写锁并发安全
func (s *userStore) Get(id uint) (*User, bool) {
    s.mu.RLock()
    defer s.mu.RUnlock()
    u, ok := s.byID[id]
    return u, ok
}

func (s *userStore) Create(u *User) {
    s.mu.Lock()
    defer s.mu.Unlock()
    u.ID = s.nextID
    s.nextID++
    s.byID[u.ID] = u
}
```

```go
// 2. Interface 隐式实现、类型断言与 if 初始化简写
type Sayer interface {
    Say()
}

type Cat struct{}
func (c Cat) Say() { fmt.Println("喵喵喵") }

var s Sayer = Cat{}
if _, ok := method.(*jwt.SigningMethodHMAC); !ok {
    return nil, errors.New("unexpected signing method")
}

if err := router.Run(":8080"); err != nil {
    log.Fatal(err)
}
```
