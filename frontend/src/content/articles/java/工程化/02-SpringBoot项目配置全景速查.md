# Spring Boot 项目配置全景速查

看配置文件不用背概念，直接打开一个真实的 Spring Boot 项目，对照下面的**代码 + 注释**看一遍就全懂了。

---

## 1. 先认门：Java 项目里配置文件都在哪？

```text
backend/
├── pom.xml                                  # 管依赖和打包（跟前端的 package.json 一模一样）
└── src/main/resources/                      # 所有配置文件都放这个目录里
    ├── application.properties               # 【核心】公共配置文件（不管本地还是线上都会读）
    ├── application-dev.properties           # 【核心】本地开发专用配置（覆盖公共文件里的同名项）
    ├── application-prod.properties          # 线上生产专用配置（上线时切换用）
    ├── db/migration/                        # Flyway 建表/改表脚本（只放正式建表加索引 SQL）
    │   └── V1__init_tables.sql
    └── mapper/                              # MyBatis 手写 SQL 的 XML 文件
        └── NoteCommentMapper.xml
```

> **记住边界**：`EXPLAIN` 这种临时查性能的命令**不要**写进上面任何文件，只在 Navicat / MySQL 命令行里手动敲。

---

## 2. 一份真实的 `application.properties`（逐行注释版）

把一个常见 Spring Boot 项目的配置拆开，基本就是下面这几块：

```properties
# ==================== 1. 决定启用哪套环境 & 项目名 ====================
spring.profiles.active=dev                   # 启动时额外加载 application-dev.properties
spring.application.name=CommunityShare       # 项目名字（打日志、做监控时会显示）
server.port=8888                             # 后端启动后监听的端口号（访问 localhost:8888）

# ==================== 2. Jackson（Java 对象 <-> JSON 怎么转） ====================
spring.jackson.date-format=yyyy-MM-dd HH:mm:ss  # Date / 时间转成 JSON 字符串的格式
spring.jackson.time-zone=GMT+8                  # 时区设为北京时间（不配容易差 8 小时）
spring.jackson.default-property-inclusion=non_null # 对象里值为 null 的字段，转 JSON 时直接省略不返回

# ==================== 3. 连接 MySQL 数据库 ====================
spring.datasource.url=jdbc:mysql://127.0.0.1:3306/community_share?useSSL=false&characterEncoding=utf-8&serverTimezone=Asia/Shanghai
spring.datasource.username=root              # 数据库账号
spring.datasource.password=${DB_PASS:123456} # 数据库密码（写法解释见代码块下方）

# ==================== 4. 数据库连接池 HikariCP（提前备好连接，不用每次重连） ====================
spring.datasource.hikari.minimum-idle=5      # 平时最少留 5 条空闲连接待命
spring.datasource.hikari.maximum-pool-size=50 # 最多同时开 50 条连接
spring.datasource.hikari.connection-timeout=30000 # 借连接最多等 30 秒，超时就报错

# ==================== 5. 连接 Redis ====================
spring.data.redis.host=127.0.0.1             # Redis 地址
spring.data.redis.port=6379                  # Redis 端口
spring.data.redis.database=3                 # 用第 3 号库（Redis 默认有 0~15 共 16 个库）

# ==================== 6. MyBatis-Plus ====================
mybatis-plus.global-config.db-config.table-prefix=tb_     # 所有表名默认带 tb_ 前缀（User -> tb_user）
mybatis-plus.mapper-locations=classpath:mapper/**/*.xml   # 去哪里找手写的 Mapper XML 文件
# 【关键调试开关】把每条发给 MySQL 的 SQL 打印到 IDEA 控制台（仅开发环境开，线上必须关！）
mybatis-plus.configuration.log-impl=org.apache.ibatis.logging.stdout.StdOutImpl

# ==================== 7. Flyway（启动时自动跑建表脚本） ====================
spring.flyway.enabled=true                   # 启动项目时自动检查并执行新 SQL 脚本
spring.flyway.locations=classpath:db/migration # SQL 脚本放的目录
spring.flyway.clean-disabled=true            # 【保命开关】禁止清空整库，防止手滑删库

# ==================== 8. 日志级别 & 文件上传限制 ====================
logging.level.root=info                      # 全局日志级别（info 看正常日志，debug 会非常吵）
spring.servlet.multipart.max-file-size=500MB # 单个上传文件最大 500MB

# ==================== 9. 自己随便起名的业务参数 ====================
jwt.secret=${JWT_SECRET:dev-local-secret-placeholder} # JWT 密钥
user.cancel.cleanup-cron=0/30 * * * * ?      # 定时任务频率：每 30 秒跑一次
user.cancel.batch-size=100                   # 定时任务每批查 100 个用户
auth.login.max-fail=5                        # 密码连续输错 5 次就锁定账号
```

### 上面代码里 3 个容易卡住的地方

1. **`${DB_PASS:123456}` 是什么语法？**
   - 意思是：**优先读电脑/服务器上的环境变量 `DB_PASS`**；如果本地没配这个环境变量，就用冒号后面的 `123456` 兜底。
   - 好处：你本地拉代码直接能跑，上线时运维通过环境变量塞入真实密码，真实密码不用写进 Git 仓库。
2. **为什么有 `application.properties` 和 `application.yml` 两种后缀？**
   - **它俩是完全一样的东西，只是写法不同**（一个用点号平铺，一个用缩进嵌套）。一个项目统一用一种就行：
   ```yaml
   # 下面这段 application.yml 和上面的 .properties 完全等价
   server:
     port: 8888
   spring:
     jackson:
       date-format: yyyy-MM-dd HH:mm:ss   # 注意：冒号后面必须有一个空格！
       time-zone: GMT+8
   ```
3. **`StdOutImpl` 为什么线上要关？**
   - 开了以后每执行一条 SQL 都会往控制台疯狂打字，本地开发用来查 SQL 特别爽，但线上高并发时能直接把服务器硬盘打满。

---

## 3. 为什么会有两份文件？（公共配置 + `dev` 覆盖）

```properties
# 文件 1：application.properties（公共底座，大家共用）
spring.profiles.active=dev                   # 指定现在激活的是 dev 环境
spring.datasource.url=jdbc:mysql://localhost:3306/app
auth.login.max-fail=5
```

```properties
# 文件 2：application-dev.properties（开发专用，只写和公共不一样的）
server.port=8888                             # 公共里没写 -> 新增这项
spring.datasource.url=jdbc:mysql://10.0.0.10:3306/app_dev  # 同名 -> 覆盖公共文件里的值！
captcha.skip-verify=true                     # 开发联调跳过验证码（千万别写进公共文件，否则线上也跳过了）
```

> **加载规则一句话**：先读 `application.properties`，再读 `application-dev.properties`，**谁同名就以后面的为准**。

---

## 4. Java 代码里怎么拿到这些配置？

写进配置文件的值，Java 代码用下面两种方式读出来：

### 方式 1：只拿 1~2 个值，直接用 `@Value`

```java
@Component
public class UserCleanupTask {

    // 从配置文件里读 user.cancel.batch-size；如果配置文件里没写，就默认用 100
    @Value("${user.cancel.batch-size:100}")
    private int batchSize;

    // 定时任务注解里也能直接读配置里的 cron 表达式
    @Scheduled(cron = "${user.cancel.cleanup-cron:0 0 * * * ?}")
    public void cleanup() {
        // 这里就能直接用 batchSize（值为 100）
    }
}
```

### 方式 2：有一整组相关配置，绑定成一个类（`@ConfigurationProperties`）

假设配置文件里有一组推送设置：
```properties
app.push.provider=log
app.push.daily-limit=10
app.push.throttle-minutes=5
```

不用写一堆 `@Value`，直接建一个类一口气全接住：
```java
@Data
@Component
@ConfigurationProperties(prefix = "app.push") // 自动把 app.push.* 填进下面的字段（短横线自动转驼峰）
public class PushProperties {
    private String provider = "log";          // 对应 app.push.provider
    private Integer dailyLimit = 10;          // 对应 app.push.daily-limit
    private Integer throttleMinutes = 5;      // 对应 app.push.throttle-minutes
}
```

之后在任意 Service 里像注入 Mapper 一样注入 `PushProperties`，直接 `pushProperties.getDailyLimit()` 就能拿到 `10`。
