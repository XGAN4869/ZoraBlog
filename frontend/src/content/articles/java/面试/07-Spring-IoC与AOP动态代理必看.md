# Spring IoC、AOP 与动态代理必看

即使之前没专门学过 AOP，只要你写过 `@Transactional`，就已经在用它了。理解 Spring 底层只需先看懂「**四个缩写分工 → 为什么横切 → 动态代理怎么实现 → 容器全景串联**」。

## 1. 一张表分清 OOP、IoC、DI、AOP

| 缩写 | 全称与中文 | 一句话回答什么问题 | 项目里的对应物 |
| :--- | :--- | :--- | :--- |
| **OOP** | Object-Oriented Programming（面向对象） | 业务对象与职责怎么划分？ | `FollowService`、`Note`、`User` |
| **IoC** | Inversion of Control（控制反转） | **对象归谁创建和管理？** | Spring 容器统一管 Bean 生命周期 |
| **DI** | Dependency Injection（依赖注入） | **对象需要的依赖从哪来？** | 构造器自动注入 `FollowMapper` |
| **AOP** | Aspect-Oriented Programming（面向切面） | **公共能力怎么横向统一加给多个方法？** | `@Transactional`、`abs/aop/` 下的日志与限流切面 |

其中 **IoC** 和 **AOP** 是 Spring 框架最核心的两根支柱。

## 2. 为什么需要 AOP？纵向业务 vs 横向切面

如果没有 AOP，统计耗时、权限校验、事务开关、操作日志这些**横跨多个业务模块的公共逻辑（横切关注点）**，就只能复制粘贴进 `follow`、`like`、`collect`、`comment` 每一个方法里。

把代码横着切一刀，就能看清 AOP 怎么把 `v1/` 业务线和 `abs/aop/` 公共能力解耦：

```text
             关注(v1)    点赞(v1)    收藏(v1)    评论(v1)
                |           |           |           |
日志切面  ==============================================  ← abs/aop/ 横向统一织入
                |           |           |           |
事务切面  ==============================================  ← @Transactional 切面
                |           |           |           |
             关注业务     点赞业务     收藏业务     评论业务  ← 纵向业务代码保持纯粹
                |           |           |           |
耗时收尾  ==============================================  ← finally 统一算耗时/提交
```

## 3. AOP 7 个核心概念白话拆解

面试常考名词辨析，记住最关键的一组包含关系即可：

```text
切面 Aspect（一整个增强模块，如 TimeLogAspect）
  ├── 切入点 Pointcut  ──→ 在哪里切？（筛选哪些方法需要增强）
  └── 通知   Advice    ──→ 什么时候干、干什么？（@Before / @Around 等逻辑）
```

| 概念 | 英文 | 白话理解 | 对应例子 |
| :--- | :--- | :--- | :--- |
| **切面** | Aspect | 完整的公共增强类（切入点 + 通知） | `TimeLogAspect` |
| **连接点** | Join Point | 程序里**所有可能被切入的候选位置** | Spring AOP 中即每个方法的执行 |
| **切入点** | Pointcut | **筛选规则**，从候选位置挑出真正要增强的 | `execution(...)` 或 `@annotation(...)` |
| **通知** | Advice | 真正要加进去的**额外逻辑与执行时机** | `@Around` 里计时、打日志、开事务 |
| **目标对象** | Target | 原本干活的业务对象 | 真实的 `FollowServiceImpl` 实例 |
| **代理对象** | Proxy | 包在目标对象外面的“外壳”，先跑切面再调真业务 | Spring 容器实际交给 Controller 的对象 |
| **织入** | Weaving | 把切面应用到目标对象的过程 | Spring AOP 在**运行期通过动态代理**织入 |

## 4. AOP 与动态代理是什么关系？（JDK vs CGLIB）

**AOP 是编程思想，动态代理是 Spring AOP 落地这套思想的底层技术手段**（AspectJ 则支持编译期/加载期直接改字节码织入）。

```mermaid
flowchart TD
    AOP["AOP (面向切面编程思想)"]
    AOP --> SAOP["Spring AOP (运行期动态代理)"]
    AOP --> AJ["AspectJ (编译期 / 加载期字节码织入)"]
    SAOP --> JDK["JDK 动态代理 (基于接口)"]
    SAOP --> CGLIB["CGLIB 动态代理 (基于继承子类)"]
```

| 对比维度 | JDK 动态代理 | CGLIB 代理 |
| :--- | :--- | :--- |
| **实现原理** | 运行期动态生成一个**实现目标接口**的代理类 | 运行期动态生成一个**继承目标类的子类** |
| **是否要求有接口** | 必须实现接口 | 不需要接口 |
| **核心机制** | `InvocationHandler` 反射拦截 | 继承子类重写方法拦截 |
| **典型限制** | 只能代理接口暴露的方法 | 无法重写 `final`、`private` 方法 |

> **立刻打通 `@Transactional` 失效面试题**：
> 1. **为什么同类内部 `this.methodB()` 事务/切面不生效？** 因为 `this` 指向的是没穿外壳的原始 `Target` 对象，直接绕过了外层的 `Proxy` 代理对象；
> 2. **为什么 `private` / `final` 方法加 `@Transactional` 不生效？** 因为 CGLIB 靠继承子类重写方法织入增强，`private` / `final` 在 Java 语法层面根本无法重写。

## 5. Spring 容器全景：IoC → DI → AOP 如何串联

```mermaid
flowchart TD
    IOC["1. IoC 容器启动 -> 实例化目标 Bean (FollowServiceImpl)"]
    IOC --> DI["2. DI 依赖注入 -> 注入 FollowMapper 等依赖"]
    DI --> CHECK{"3. 检查是否匹配任何切面 (@Transactional / @Aspect)?"}
    CHECK -->|"匹配"| PROXY["4. AOP 创建代理对象 (Proxy 包裹 Target)"]
    CHECK -->|"不匹配"| RAW["直接放入容器"]
    PROXY --> CTRL["5. Controller 注入拿到的是代理对象 Proxy"]
    CTRL --> RUN["6. 调用 follow() -> 依次经过事务/日志切面 -> joinPoint.proceed() -> 真业务"]
```

## 6. 实战设计题：如何用 AOP 记录敏感操作审计日志？

> **场景**：需要给「修改昵称、删除笔记、修改密码、注销账号」记录操作人、时间、操作类型和是否成功。怎么让 Spring 知道只拦截这几个方法，而不拦普通查询？

- **为什么不能用 `execution` 按包扫描？** 这几个敏感操作分散在 `UserService`、`NoteService`、`AuthService` 等不同业务模块里，方法名也没有统一前缀，用包路径表达式会误伤大量普通方法，且每次新增敏感操作都要去改切面表达式（高耦合）。
- **标准工程解：自定义注解 + `@annotation` 精准打标**
  1. 在 `abs/aop/` 下定义自定义注解 `@AuditLog(action = "...")`；
  2. 只在真正需要审计的业务方法上贴 `@AuditLog`，写明操作类型（声明式、一眼可见、对业务零侵入）；
  3. 切面用 `@Around("@annotation(auditLog)")` 统一拦截：在 `try` 里 `joinPoint.proceed()`，在 `catch` 里标记 `success = false` 并**原样重抛异常**，在 `finally` 里结合登录上下文（操作人）、当前时间、`auditLog.action()` 与执行结果统一落审计日志。
