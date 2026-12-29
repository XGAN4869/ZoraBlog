# Spring IoC 与 Bean 核心机制

> 定义参考：[二哥的 Java 进阶之路 - Spring IoC 扫盲](https://javabetter.cn/springboot/ioc.html#%E6%98%AF%E4%BD%95)

## 1. 为什么需要 IoC？

没有 Spring 时，想跑通一个业务模块，必须在 `main()` 里自己排顺序手写一长串 `new`：

```java
DataSource ds = new DataSource("mysql://...", "root", "123456");
UserMapper userMapper = new UserMapper(ds);
UserCleanupService userService = new UserCleanupServiceImpl(userMapper, ...); // 依赖十几个对象
UserCleanupTask task = new UserCleanupTask(userMapper, userService);
```

模块一多，手动 `new` 会导致**高耦合**（换实现类或加依赖要大面积改 `new` 链）、**难管单例**（容易重复创建连接池）且**没法统一织入事务/配置/定时等能力**。

**IoC（控制反转）就是把“造对象、排顺序、传依赖”的权力全部交给 Spring 容器接管。**

## 2. 从启动代码对上 5 个核心概念

在类头顶写 `@` 注解交给 Spring 管，核心其实就是两个动作：**“放进去”**和**“拿出来塞给别人”**。

- **放进容器（= 变成 `Bean`）**：在类头顶写 `@RestController` / `@Service` / `@Component` / `@Mapper`，意思是让 Spring 启动时帮我造好对象、放进大仓库里存着。存进去的每一个对象，就叫一个 **Bean**。
- **从容器拿出来塞给别人（= `DI` 依赖注入）**：比如 `UserCleanupTask.java` 里写了两行字段：

```java
private final UserMapper userMapper;
private final UserCleanupService userCleanupService;
```

这里既没有 `= new ...`，也没自己赋值，但运行起来它俩都不是 `null`——因为 Spring 造 `UserCleanupTask` 的时候，自动从仓库里把现成的 `userMapper` 和 `userCleanupService` 拿出来塞进去了。**“Spring 自动把你需要的对象塞给你”这个动作，就叫 DI（依赖注入）**（项目里常用 `@Autowired` 或 Lombok 的 `@RequiredArgsConstructor` 来触发这个“自动塞进来”的动作）。

剩下 3 个词只是给上面这两步起的“总称”和“容器名字”：

- **IoC（控制反转）**：就是“别自己 `new`，全交给 Spring 造 + 塞”这套整体思想。
- **`BeanFactory` / `ApplicationContext`**：就是上面说的那个大仓库（Spring 容器）本身。`BeanFactory` 是简陋毛坯仓库，`ApplicationContext` 是功能齐全的精装大仓库（Spring Boot 默认用它）。

这 5 个词是一套绑在一起的——只要你在项目里写了一个 `@Service`（造 Bean）又在别处用了它（DI 注入），这 5 个概念就已经全参与进来了。

再对照启动类 `CommunityShareApplication.java` 看一眼这个“精装大仓库”：

```java
ConfigurableApplicationContext context = SpringApplication.run(CommunityShareApplication.class, args);
ConfigurableEnvironment env = context.getEnvironment();
log.info("启动成功，端口：{}", env.getProperty("server.port"));
```

`ConfigurableApplicationContext` 是 `ApplicationContext` 的子接口。`run(...)` 一启动，容器就在后台自动完成读配置、造 Bean、DI 连线并存进一级缓存 `singletonObjects`，平时只需注入使用，不用手写 `getBean()`。

| 术语 | 一句话大白话 | 项目里的对应物 |
| :--- | :--- | :--- |
| **IoC（控制反转）** | **思想**：对象不再由程序员主动 `new`，改由 Spring 容器创建和托管 | 全项目几乎看不到 `new XxxService()` / `new XxxMapper()` |
| **DI（依赖注入）** | **实现方式**：容器造对象时，自动把需要的依赖塞进去 | `@RequiredArgsConstructor` 构造器注入（主流推荐）、`@Autowired` / `@Resource` 字段注入 |
| **Bean** | 由 IoC 容器创建并托管的**普通 Java 对象**（默认全局单例 `singleton`） | 带 `@Component` / `@Service` / `@RestController` / `@Mapper` 的实例 |
| **`BeanFactory`** | 最基础版容器：只管存 Bean 和按需 `getBean()`（懒加载） | Spring 底层核心接口 |
| **`ApplicationContext`** | **升级版容器**（继承 `BeanFactory`）：增加读配置（`Environment`）、发事件、启动预加载单例 | `SpringApplication.run(...)` 返回的 `context` 变量本身 |

> **常见误区纠偏**：IoC **不是**“把 `new Mapper` 放进定时任务”，而是放进 **`ApplicationContext` 容器底座**。无论是前端 HTTP 请求（`Controller → Service → Mapper`）还是后台定时任务，全靠 IoC 底座支撑；只有进容器的对象，Spring 才能顺手给它加 `@Value`、`@Transactional`、`@Scheduled` 等能力。

## 3. Spring 的运行模式：哪些进容器当 Bean，哪些自己 `new`？

Spring 的工作模式就两步：**启动时把干活的组件一次性 `new` 出 1 套并连好线，放进容器常驻；运行时所有请求共用这套组件，各自临时 `new` 自己的数据。**

```mermaid
flowchart LR
    U1["张三请求 /note/1"] --> CTL
    U2["李四请求 /note/2"] --> CTL

    subgraph CTX["Spring 容器 ApplicationContext（启动时造 1 套单例 Bean，常驻内存）"]
        direction LR
        CTL["NoteController (@RestController)"] -->|"注入"| SVC["NoteServiceImpl (@Service)"]
        SVC -->|"注入"| MAP["NoteMapper (@Mapper)"]
    end

    SVC -.->|"方法内临时 new"| V1["VO: 笔记A（张三）"]
    SVC -.->|"方法内临时 new"| V2["VO: 笔记B（李四）"]
```

对照代码一眼就能分清：

```java
// ✅ 进容器当 Bean（固定工具链，全站共用 1 个，成员里不存某用户的临时数据）
@Service
@RequiredArgsConstructor
public class NoteServiceImpl implements NoteService {
    private final NoteMapper noteMapper; // ✅ Mapper 本身也是容器里的 Bean

    public NoteDetailVO detail(Long id) {
        Note note = noteMapper.selectById(id); // ❌ 查出来的临时数据，不是 Bean
        NoteDetailVO vo = new NoteDetailVO();  // ❌ 每次请求自己 new，绝不加 @Component
        vo.setTitle(note.getTitle());
        return vo;
    }
}
```

- **为什么 `VO` / `Entity` 不能当 Bean？** Bean 默认是**全局单例**（想每次 `new` 需显式加 `@Scope("prototype")`）；如果把 `NoteDetailVO` 放进容器变成全站 1 个，张三和李四并发请求就会互相覆盖 `title` 串数据。
- **为什么 `Controller` / `Service` / `Mapper` / `Task` 要当 Bean？** 它们成员里只放固定依赖或配置，全站共用 1 个不会串数据；且必须进容器，Spring 才能给它们注入依赖、套事务代理或挂 `@Scheduled`（删掉 `@Component` 就会静默失效）。

## 4. 常用写法与 2 个高频坑

- **注册 Bean**：`@RestController`（接口层）、`@Service`（业务层）、`@Mapper`（持久层，靠代理工厂生成实例）、`@Component`（通用组件）、`@Configuration` + `@Bean`（手动注册第三方类）。
- **注入与读配置（推荐构造器注入）**：

```java
@Component
@RequiredArgsConstructor // 生成含所有 final 字段的构造方法 -> 构造器注入（比字段 @Autowired 更推荐）
public class UserCleanupTask {
    @Value("${user.cancel.batch-size:100}") // 读配置，缺省值 100
    private int batchSize;
    private final UserMapper userMapper;
    private final UserCleanupService userCleanupService;
}
```

- **高频坑 1（手写 `new` 绕开容器）**：自己 `new UserCleanupServiceImpl(...)` 出来的对象没有经过容器，`@Transactional` 和 `@Value` 全都会失效。
- **高频坑 2（构造器循环依赖）**：`A` 构造要 `B`、`B` 构造要 `A`，连半成品对象都造不出来，三级缓存救不了，启动直接报错。

## 5. 补充：为什么接口 `@Mapper` 也能当 Bean？（`FactoryBean` 代工厂）

`FactoryBean` 是 Spring 规定好的一个极简接口，核心就一个方法 **`getObject()`**：

```java
public interface FactoryBean<T> {
    T getObject(); // 👈 核心：在这里自己写“怎么造出真正要用的对象”
}
```

用刚才的 `UserMapper` 走一遍，看看它干了什么：

### 1）这个“特殊的 Bean”干嘛了？——当“代工厂”，在 Spring 仓库里占坑
因为 `UserMapper` 是接口，Spring 没法直接 `new UserMapper()` 放进仓库。所以 MyBatis 专门写了一个类叫 `MapperFactoryBean`（它实现了 `FactoryBean` 接口），把**这个代工厂对象**放进 Spring 仓库占住坑位。

### 2）`getObject()` 干嘛了？——写“自定义造对象”的代码
在这个代工厂里，MyBatis 实现了 `getObject()` 方法，里面写的不是 `new`，而是 MyBatis 自己那套“生成隐形代理对象”的逻辑（简化理解如下）：

```java
public class MapperFactoryBean implements FactoryBean<UserMapper> {

    @Override
    public UserMapper getObject() {
        // 👇 这就是“自定义创建对象的逻辑”：
        // 用动态代理现场造一个能执行 @Select SQL 的 UserMapper 代理对象并返回
        return sqlSession.getMapper(UserMapper.class);
    }
}
```

### 3）注入时发生了什么？
当 `UserCleanupTask` 向 Spring 要对象时，Spring 会做个判断：
- **要的是普通 Bean**（比如 `UserCleanupServiceImpl`，没有实现 `FactoryBean`）：Spring 直接把仓库里存的**它自己**递给你。
- **要的是 `FactoryBean`**（比如上面的 `MapperFactoryBean`，实现了 `FactoryBean`）：Spring 一看“哦，这是个代工厂”，**不会把代工厂本身递给你**，而是自动替你点一下 **`getObject()`**，把**造出来的成品（`UserMapper` 代理对象）**递给 `UserCleanupTask`。

> **一句话记死**：
> - **普通 Bean**：Spring 替你 `new`，仓库里存什么就给什么；
> - **特殊的 Bean（`FactoryBean`）**：Spring 管不了怎么 `new`，干脆让你自己写个 **`getObject()`** 方法来造，别人要的时候，Spring 帮你调一下 `getObject()` 把成品交出去。
