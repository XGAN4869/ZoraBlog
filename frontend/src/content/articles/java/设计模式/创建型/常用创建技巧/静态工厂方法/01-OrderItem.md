# 静态工厂方法：把 `new` 封装起来

> **静态工厂方法**让调用方通过一个有名字的 `static` 方法取得所需的实例。方法内部可以创建新对象，也可以返回已有实例。

---

## 一、为什么不直接到处 `new`？（一图看懂）

如果你在业务代码里到处直接 `new AlipayProcessor()`，一旦哪天默认支付要切微信、或者构造器加了新参数，你就得满项目翻代码改 N 处。把 `return new AlipayProcessor()` 封装进一个静态工厂方法后，调用方只认方法入口，以后改实现只改这 1 行：

```svg
<svg viewBox="0 0 800 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="到处直接 new 与静态工厂封装 return new 的对比图">
  <defs>
    <marker id="sf-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M1 1 L9 5 L1 9 Z" fill="var(--primary)" />
    </marker>
    <marker id="sf-muted" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M1 1 L9 5 L1 9 Z" fill="var(--muted-foreground)" />
    </marker>
  </defs>
  <style>
    .sf-t { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--foreground); }
    .sf-m { font-family: var(--mono); fill: var(--foreground); }
    .sf-sub { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--muted-foreground); font-size: 11px; }
    .sf-panel { fill: var(--secondary); stroke: var(--border); stroke-width: 1.2; rx: 10; }
    .sf-box { fill: var(--card); stroke: var(--border); stroke-width: 1.2; rx: 7; }
    .sf-hi { fill: var(--accent); stroke: var(--primary); stroke-width: 1.4; rx: 7; }
    .sf-line { stroke: var(--primary); stroke-width: 1.5; fill: none; marker-end: url(#sf-arrow); }
    .sf-dash { stroke: var(--muted-foreground); stroke-width: 1.3; stroke-dasharray: 4 3; fill: none; marker-end: url(#sf-muted); }
  </style>

  <!-- 左侧：到处直接 new -->
  <rect x="12" y="12" width="374" height="196" class="sf-panel" />
  <text x="26" y="34" class="sf-t" font-size="12.5" font-weight="700">❌ 到处直接 new（散落耦合，牵一发动全身）</text>

  <rect x="26" y="48" width="144" height="32" class="sf-box" />
  <text x="98" y="68" text-anchor="middle" class="sf-m" font-size="11">MembershipService</text>
  <path d="M170 64 L204 64" class="sf-dash" />
  <rect x="206" y="48" width="166" height="32" class="sf-box" />
  <text x="289" y="68" text-anchor="middle" class="sf-m" font-size="10.5">new AlipayProcessor()</text>

  <rect x="26" y="90" width="144" height="32" class="sf-box" />
  <text x="98" y="110" text-anchor="middle" class="sf-m" font-size="11">OrderService</text>
  <path d="M170 106 L204 106" class="sf-dash" />
  <rect x="206" y="90" width="166" height="32" class="sf-box" />
  <text x="289" y="110" text-anchor="middle" class="sf-m" font-size="10.5">new AlipayProcessor()</text>

  <rect x="26" y="132" width="144" height="32" class="sf-box" />
  <text x="98" y="152" text-anchor="middle" class="sf-m" font-size="11">RefundService</text>
  <path d="M170 148 L204 148" class="sf-dash" />
  <rect x="206" y="132" width="166" height="32" class="sf-box" />
  <text x="289" y="152" text-anchor="middle" class="sf-m" font-size="10.5">new AlipayProcessor()</text>

  <text x="26" y="188" class="sf-sub">一旦要换成 WechatProcessor 或加构造参数 → 必须改 N 处</text>

  <!-- 右侧：静态工厂封装 return new -->
  <rect x="414" y="12" width="374" height="196" class="sf-panel" />
  <text x="428" y="34" class="sf-t" font-size="12.5" font-weight="700">✅ 静态工厂封装 return new（统一收口，只改 1 处）</text>

  <rect x="428" y="54" width="124" height="28" class="sf-box" />
  <text x="490" y="72" text-anchor="middle" class="sf-m" font-size="10.5">MembershipService</text>
  <rect x="428" y="92" width="124" height="28" class="sf-box" />
  <text x="490" y="110" text-anchor="middle" class="sf-m" font-size="10.5">OrderService</text>
  <rect x="428" y="130" width="124" height="28" class="sf-box" />
  <text x="490" y="148" text-anchor="middle" class="sf-m" font-size="10.5">RefundService</text>

  <path d="M552 68 L586 104" class="sf-line" />
  <path d="M552 106 L586 106" class="sf-line" />
  <path d="M552 144 L586 108" class="sf-line" />

  <rect x="588" y="54" width="186" height="104" class="sf-hi" />
  <text x="681" y="78" text-anchor="middle" class="sf-m" font-size="9.8" font-weight="700">PayProcessor.createDefault()</text>
  <text x="681" y="100" text-anchor="middle" class="sf-m" font-size="10.5">return new</text>
  <text x="681" y="116" text-anchor="middle" class="sf-m" font-size="10.5">AlipayProcessor();</text>
  <text x="681" y="142" text-anchor="middle" class="sf-sub">唯一入口：换微信只改这 1 行</text>

  <text x="428" y="188" class="sf-sub">再往前走一步，连手写工厂都省掉 → 交给 Spring IoC 容器</text>
</svg>
```

总结下来，静态工厂方法相比直接 `new` 有 **3 个核心好处**：

1. **封装 `new`、统一修改、降耦合**：对外只返回接口类型以隐藏具体实现（如 `List.of()`，或直接在接口上写 `PayProcessor.createDefault()` 内部 `return new AlipayProcessor()`）；以后换微信支付只改这 1 处。
2. **见名知意，比构造器好读**：弥补构造器不能起名字、布尔参数难区分的缺陷（如 `OrderItem.desc("id")` 一眼看懂是降序，不用猜 `new OrderItem("id", false)` 里的 `false`）。
3. **控制实例创建 / 复用缓存**：不必每次都 `new` 新对象（如 `Integer.valueOf(1)` 优先从缓存池取现成对象，省内存）。

> **延伸阅读**：把 `return new AlipayProcessor()` 封装进静态工厂是解耦的第一步；在 Spring 项目里，我们进一步把整个“造对象 + 切换实现（`@Primary` / `@Qualifier`）”交给容器托管，详见 [Spring IoC 与 Bean 核心机制](../../../../Spring/01-Spring-IoC扫盲：从手写new到Bean与ApplicationContext.md)。

---

## 二、实战案例 1：MyBatis-Plus 的 `OrderItem.desc()`

```java
// ✅ 静态工厂方法：语义清晰，不用猜 true/false
Page<Note> page = new Page<>(1, 10);
page.addOrder(
    OrderItem.desc("like_count"),
    OrderItem.desc("create_time")
);

// ❌ 如果直接 new，调用方得翻源码才知道 false 是降序
// page.addOrder(new OrderItem("like_count", false));
```

`Page` 内部通过 `List<OrderItem> orders = new ArrayList<>()` 存储排序规则（`List` 与 `ArrayList` 体现向上转型，`OrderItem` 指定泛型 `E`）。`OrderItem` 用静态工厂方法 `asc()` / `desc()` 封装好排序对象后，由 `Page.addOrder()` 加入列表。

最终执行 [`selectPage()`](../../../../速查/04-MyBatis-Plus常用API速查.md) 时，分页拦截器读取 `orders`，拼出 SQL 的 `ORDER BY` 子句交给数据库执行：

```java
// 1. 构造分页对象，并通过静态工厂方法挂载排序规则
Page<NoteComment> p = new Page<>(page, size);
p.addOrder(OrderItem.desc("id"));

// 2. 执行 selectPage：分页拦截器自动拼上 ORDER BY id DESC LIMIT ...
noteCommentMapper.selectPage(p, new LambdaQueryWrapper<NoteComment>()
        .eq(NoteComment::getNoteId, noteId)
        .eq(NoteComment::getRootId, 0L));

// 3. 组装 VO 返回（NoteCommentPageVO.of(...) 同样是静态工厂方法）
List<NoteCommentVO> records = toVOList(p.getRecords(), note, me, true);
return NoteCommentPageVO.of(p.getTotal(), page, size, nvl(note.getCommentCount()), records);
```

> **实战对比**：排序字段固定时，业务里也常直接写在 `LambdaQueryWrapper` 上（`.orderByDesc(NoteComment::getId)`），避免手写字符串列名；需要按前端传参动态组装多列排序时，用 `p.addOrder(OrderItem.desc(...))` 更灵活。

---

## 三、实战案例 2：项目里随处可见的静态工厂写法

```java
// 1. 隐藏具体实现类，方便统一修改（面向接口编程）
public interface PayProcessor {
    void pay();

    static PayProcessor createDefault() {
        return new AlipayProcessor(); // 以后切微信，全项目只改这一行
    }
}

// 2. 语义化组装 DTO / VO（常见命名：of / from / valueOf / create）
NoteCommentPageVO vo = NoteCommentPageVO.of(total, page, size, count, records);

// 3. JDK 标准库自带（隐藏内部实现 + 复用缓存）
List<String> list = List.of("a", "b");
Integer num = Integer.valueOf(1);
```

---

## 四、什么时候用静态工厂，什么时候直接 `new`？

- **直接 `new`**：参数少、含义一眼看懂、也不会换具体实现时，别过度封装。
- **用静态工厂方法**：想把 `new` 集中收口方便以后切换实现、参数含布尔值/同类型容易搞混，或者想复用缓存对象时。

> 注：静态工厂方法属于 Java 常用创建技巧，和 GoF 23 种设计模式里靠“父类声明抽象方法 + 子类重写”的工厂方法模式不是一回事，日常写代码先用好它把 `new` 封装干净即可。

## 五、静态工具和静态工厂，都能返回对象，怎么分？

看调用方想做什么。假设短信 SDK 提供下面两个方法，它们都返回对象。

| 判断维度 | 静态工具方法 | 静态工厂方法 |
| :--- | :--- | :--- |
| 调用示例 | `SmsMask.hide(phone)` | `SmsClient.create(apiKey)` |
| 调用目的 | 把手机号脱敏，得到处理结果 | 取得一个能发短信的客户端 |
| 是否使用 `static` | 是 | 是 |
| 能否包含业务规则 | 可以，例如保留后四位 | 可以，例如按地区选择实现 |
| 内部能否 `new` 对象 | 可以 | 可以，也可以复用已有实例 |

即使 `hide` 每次都创建新字符串，它仍在做脱敏。即使 `create` 每次都返回同一个客户端，它仍在提供实例。**看方法对调用者承诺的用途，光看返回类型或 `new` 都分不出来。**

拿到客户端后，谁来把它交给业务类？见 [Spring IoC：从下载 JAR 到注入 SmsClient](/articles/java-spring-ioc-basics#section-7)。

[返回设计模式目录](../../../00-设计模式目录.md)
