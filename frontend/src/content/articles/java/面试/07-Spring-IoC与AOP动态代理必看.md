# Spring AOP 扫盲：动态代理与切面核心

> 只要你用过 `@Transactional`，就已经在用 AOP 了。理解 AOP 只抓三件事：**为什么横切 → 动态代理怎么套外衣 → 怎么写与为什么会失效**。

## 1. 为什么需要 AOP？

事务开关、耗时统计、权限校验、操作日志这些**横跨多个业务模块的公共逻辑（横切关注点）**，如果不抽离，只能复制粘贴到每个 Service 方法里。AOP 让业务类只写核心逻辑，公共逻辑由切面统一织入方法前后。

```text
             关注(v1)    点赞(v1)    收藏(v1)    评论(v1)
                |           |           |           |
事务/日志切面 ==========================================  ← 横向统一织入（无侵入）
                |           |           |           |
             关注业务     点赞业务     收藏业务     评论业务  ← 纵向业务保持纯粹
```

记住 3 个核心词就够用：
- **切面（Aspect）**：公共增强类本身（标 `@Aspect` + `@Component`）；
- **切入点（Pointcut）**：切哪里？批量按包扫用 `execution(...)`，精准点名分散方法（如敏感操作审计）用 **自定义注解 + `@annotation(...)`**；
- **通知（Advice）**：什么时候干？日常几乎全用 **`@Around`**（能包住执行前后、异常和返回值，记得必须 `return joinPoint.proceed()`）。

## 2. 底层原理：动态代理（JDK vs CGLIB）

**AOP 是思想，动态代理是 Spring AOP 的实现手段。** 容器在 Bean 初始化后，如果发现它匹配切面（如带 `@Transactional`），放进容器的就不是原对象，而是包了一层“代理外衣”的代理对象。

```mermaid
flowchart LR
    CALL["调用方"] --> PROXY["代理外衣 (开事务 / 计时)"]
    PROXY --> TARGET["原始对象 (真业务)"]
    TARGET --> PROXY2["代理外衣 (提交或回滚 / 打日志)"]
```

| 对比维度 | JDK 动态代理 | CGLIB 动态代理 |
| :--- | :--- | :--- |
| **实现方式** | 运行期生成**实现目标接口**的代理类（`InvocationHandler` 拦截） | 运行期生成**继承目标类的子类**（重写父类方法拦截） |
| **前置要求** | 目标类必须实现接口 | 不要求接口，但**不能代理 `final` 类或 `final` / `private` 方法** |

> **一句话打通所有 AOP / 事务失效坑**：
> 1. **同类内部 `this.methodB()` 失效**：`this` 是没穿外衣的原始对象，直接绕开了代理；
> 2. **`private` / `final` 方法失效**：子类根本重写不了；
> 3. **异常被 `catch` 吞掉不重抛**：代理外衣感知不到异常，事务照常提交。

## 3. 最简 `@Around` 切面模板（自定义注解精准拦截）

```java
// 1. 定义标记注解
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface AuditLog {
    String action();
}

// 2. 切面类：@Aspect 与 @Component 必须成对出现
@Aspect
@Component
@Slf4j
public class AuditLogAspect {

    @Around("@annotation(auditLog)")
    public Object around(ProceedingJoinPoint joinPoint, AuditLog auditLog) throws Throwable {
        long start = System.nanoTime();
        try {
            return joinPoint.proceed(); // 放行原方法并把返回值传出去
        } finally {
            log.info("action={} cost={}ms", auditLog.action(), (System.nanoTime() - start) / 1_000_000.0);
        }
    }
}
```
