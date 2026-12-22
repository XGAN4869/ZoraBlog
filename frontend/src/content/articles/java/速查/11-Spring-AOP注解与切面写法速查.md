# Spring AOP 注解与切面写法速查

> **一句话定位**：AOP（面向切面编程）就是把分散在多个业务里的公共逻辑（耗时统计、操作日志、权限校验、事务、限流）抽成独立切面，在不改业务代码的前提下统一织入方法前后。

## 项目目录落位：AOP 代码放哪里？

结合你项目的包结构一眼看懂「**纵向业务** vs **横向切面**」：

```text
com.community.web
├── abs/                 ← 横向公共底座（跨所有业务模块的统一拦截/增强）
│   ├── aop/             ← 放切面类（@Aspect）与自定义注解（如 @AuditLog / @RateLimit）
│   ├── handle/          ← 全局异常处理等统一拦截
│   └── BaseController   ← 公共基类
├── common/              ← 基础设施（config / security / storage / utils / websocket）
└── v1/                  ← 纵向具体业务（follow / note / like / search / login），保持纯粹干净
```

## 核心注解与 5 种通知速查

| 注解 | 作用 / 执行时机 | 必看坑点 |
| :--- | :--- | :--- |
| `@Aspect` | 声明当前类是一个切面 | **必须同时加 `@Component`**，否则 Spring 容器扫描不到 |
| `@Pointcut("...")` | 抽取可复用的切入点规则 | 多个通知共用同一套筛选规则时抽成空方法 |
| `@Before` | 前置通知：目标方法执行**前** | 不能阻止目标方法执行（除非抛异常） |
| `@AfterReturning` | 返回通知：目标方法**正常返回后** | 抛异常时不会执行 |
| `@AfterThrowing` | 异常通知：目标方法**抛异常后** | 可拿到异常对象做告警或记录失败日志 |
| `@After` | 最终通知：无论成功还是异常都执行 | 类似 `finally`，拿不到返回值 |
| `@Around` | **环绕通知**：完整包裹整个方法调用 | **最常用、能力最强**；必须 `return joinPoint.proceed()`，否则原方法不执行或丢返回值 |

```mermaid
flowchart TD
    CALL["调用代理方法 (如 follow)"] --> A1["@Around 前半段 (记录开始时间 / 鉴权)"]
    A1 --> BF["@Before"]
    BF --> PROCEED["joinPoint.proceed() -> 执行真实业务"]
    PROCEED -->|"正常返回"| AR["@AfterReturning"]
    PROCEED -->|"抛出异常"| AT["@AfterThrowing"]
    AR --> AF["@After"]
    AT --> AF
    AF --> A2["@Around 后半段 (finally 算耗时 / 落日志)"]
```

## 怎么圈定哪些方法要增强：`execution` vs `@annotation`

| 切入点写法 | 适用场景 | 示例 |
| :--- | :--- | :--- |
| `execution(...)` | **按包/类/方法名批量匹配**（如所有 Service 统一统计耗时） | `execution(public * com.community.web.v1..service.impl.*.*(..))` |
| `@annotation(...)` | **精准点名分散在各模块的零散方法**（如改昵称、删笔记、改密码、注销账号等敏感操作） | `@annotation(com.community.web.abs.aop.AuditLog)` |

> **选型一句话**：整层批量扫用 `execution`；跨模块零散点名（尤其敏感操作日志、限流、防重提交）一律用 **自定义注解 + `@annotation`**。

## 你已经在用的 Spring 内置 AOP 注解

| 注解 | 背后由 AOP 统一接管的逻辑 |
| :--- | :--- |
| `@Transactional` | 方法前开事务、正常提交、遇异常回滚 |
| `@Async` | 把方法投递给异步线程池执行 |
| `@Cacheable` | 执行前查缓存命中直接返，未命中执行后写缓存 |
| `@PreAuthorize` | 执行前校验登录态与角色权限 |

## 2 套可直接复制的代码模板

### 模板 1：按包路径统一记录方法耗时（`execution` + `@Around`）

```java
// 放在 com.community.web.abs.aop 包下
@Aspect
@Component
@Slf4j
public class TimeLogAspect {

    @Around("execution(public * com.community.web.v1.follow.service.impl.FollowServiceImpl.*(..))")
    public Object recordTime(ProceedingJoinPoint joinPoint) throws Throwable {
        long start = System.nanoTime();
        try {
            // 核心：放行并执行目标业务方法，务必把返回值 return 出去
            return joinPoint.proceed();
        } finally {
            double costMs = (System.nanoTime() - start) / 1_000_000.0;
            log.info("{} 耗时 {}ms", joinPoint.getSignature().getName(), costMs);
        }
    }
}
```

### 模板 2：自定义注解精准记录敏感操作日志（`@annotation`）

适合「修改昵称、删除笔记、修改密码、注销账号」这类分散在不同 Service 的方法：

```java
// 1. 定义标记注解（com.community.web.abs.aop.AuditLog）
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface AuditLog {
    String action(); // 操作类型，如 "UPDATE_NICKNAME" / "DELETE_NOTE"
}

// 2. 在需要记录的业务方法上贴注解（业务代码零侵入）
@AuditLog(action = "DELETE_NOTE")
public void deleteNote(Long noteId) {
    // 纯业务逻辑
}

// 3. 切面拦截所有带 @AuditLog 的方法
@Aspect
@Component
@Slf4j
public class AuditLogAspect {

    @Around("@annotation(auditLog)")
    public Object recordAudit(ProceedingJoinPoint joinPoint, AuditLog auditLog) throws Throwable {
        boolean success = true;
        try {
            return joinPoint.proceed();
        } catch (Throwable ex) {
            success = false;
            throw ex; // 务必重新抛出，绝不能静默吞掉业务异常
        } finally {
            // 记录：操作人、操作时间、auditLog.action()、是否成功
            log.info("audit action={}, method={}, success={}",
                    auditLog.action(), joinPoint.getSignature().getName(), success);
        }
    }
}
```

## AOP 4 个高频失效坑速查

| 踩坑现象 | 根因 | 正确写法 |
| :--- | :--- | :--- |
| 切面完全不触发 | 只写了 `@Aspect` 忘了 `@Component` | 两个注解成对加 |
| 同类内部 `this.b()` 调增强方法不生效 | 绕过了 Spring 代理对象（和 `@Transactional` 同根因） | 拆到另一个 Bean，或通过注入代理调用 |
| `private` / `final` 方法不生效 | CGLIB 通过生成子类重写方法实现代理，重写不了 `private`/`final` | 被增强方法保持 `public` 且非 `final` |
| 接口返回 `null` 或异常被吞 | `@Around` 忘了 `return joinPoint.proceed()` 或 `catch` 后没 `throw` | `return joinPoint.proceed()` + `catch` 后原样 `throw ex` |
