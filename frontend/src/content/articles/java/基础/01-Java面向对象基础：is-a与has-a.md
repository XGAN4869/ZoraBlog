# Java 面向对象基础：`is-a` 与 `has-a`

> **先记死核心结论**：
> - **`extends`（继承）和 `implements`（实现接口）都算 `is-a`（“是一个”）关系**——都能直接做父类型赋值（向上转型）。
> - **`has-a`（“有一个”）跟 `extends` / `implements` 都没关系，它是成员变量（组合）**——也就是在一个类里面写了一个属性字段。

---

## 1. 一张表分清 `is-a` 与 `has-a`

| 关系 | 大白话 | Java 写法 | 举例 | 能不能这样赋值？ |
| :--- | :--- | :--- | :--- | :--- |
| **`is-a`（继承）** | 是一个 | `class Dog extends Animal` | 狗 是 一种动物 | `Animal a = new Dog();` ✅ 可以 |
| **`is-a`（实现接口）** | 是一个（具备该角色） | `class FollowServiceProxy implements FollowService` | 代理类 是 一个 `FollowService` | `FollowService b = proxy;` ✅ 可以 |
| **`has-a`（组合/持有）** | 有一个 | `class Car { private Engine engine; }` | 汽车 有 一个发动机 | `Engine e = new Car();` ❌ 不行（汽车不是发动机） |

```svg
<svg viewBox="0 0 800 225" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="is-a 继承实现与 has-a 组合关系对比图">
  <defs>
    <marker id="oop-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M1 1 L9 5 L1 9 Z" fill="var(--primary)" />
    </marker>
    <marker id="oop-muted" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M1 1 L9 5 L1 9 Z" fill="var(--muted-foreground)" />
    </marker>
  </defs>
  <style>
    .oop-t { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--foreground); }
    .oop-m { font-family: var(--mono); fill: var(--foreground); }
    .oop-sub { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--muted-foreground); font-size: 11px; }
    .oop-panel { fill: var(--secondary); stroke: var(--border); stroke-width: 1.2; rx: 10; }
    .oop-box { fill: var(--card); stroke: var(--border); stroke-width: 1.2; rx: 7; }
    .oop-hi { fill: var(--accent); stroke: var(--primary); stroke-width: 1.4; rx: 7; }
    .oop-line { stroke: var(--primary); stroke-width: 1.5; fill: none; marker-end: url(#oop-arrow); }
    .oop-dash { stroke: var(--muted-foreground); stroke-width: 1.4; stroke-dasharray: 5 4; fill: none; marker-end: url(#oop-muted); }
  </style>

  <!-- 左侧：is-a -->
  <rect x="12" y="12" width="376" height="200" class="oop-panel" />
  <text x="26" y="35" class="oop-t" font-size="13" font-weight="700">is-a（“是一个” → 允许父类型赋值）</text>

  <rect x="26" y="50" width="144" height="44" class="oop-box" />
  <text x="98" y="70" text-anchor="middle" class="oop-m" font-size="11.5" font-weight="700">Dog</text>
  <text x="98" y="85" text-anchor="middle" class="oop-sub">extends</text>
  <path d="M170 72 L222 72" class="oop-line" />
  <rect x="224" y="50" width="148" height="44" class="oop-hi" />
  <text x="298" y="70" text-anchor="middle" class="oop-m" font-size="11.5" font-weight="700">Animal</text>
  <text x="298" y="85" text-anchor="middle" class="oop-m" font-size="9.8">Animal a = new Dog();</text>

  <rect x="26" y="110" width="144" height="44" class="oop-box" />
  <text x="98" y="130" text-anchor="middle" class="oop-m" font-size="10.5" font-weight="700">WechatProcessor</text>
  <text x="98" y="145" text-anchor="middle" class="oop-sub">implements</text>
  <path d="M170 132 L222 132" class="oop-dash" />
  <rect x="224" y="110" width="148" height="44" class="oop-hi" />
  <text x="298" y="130" text-anchor="middle" class="oop-m" font-size="11" font-weight="700">PayProcessor</text>
  <text x="298" y="145" text-anchor="middle" class="oop-m" font-size="9.5">PayProcessor p = ...;</text>

  <text x="26" y="182" class="oop-sub">本质：身份一致（子类/实现类都能顶替父类型上场）</text>
  <text x="26" y="199" class="oop-sub">常见场景：集合向上转型、Spring DI 注入、AOP 动态代理</text>

  <!-- 右侧：has-a -->
  <rect x="412" y="12" width="376" height="200" class="oop-panel" />
  <text x="426" y="35" class="oop-t" font-size="13" font-weight="700">has-a（“有一个” → 成员变量 / 组合）</text>

  <rect x="426" y="54" width="348" height="96" class="oop-box" />
  <text x="442" y="76" class="oop-m" font-size="11.5" font-weight="700">class MembershipService {</text>
  <rect x="448" y="88" width="306" height="34" class="oop-hi" />
  <text x="460" y="109" class="oop-m" font-size="10.5">private final PayProcessor payProcessor;</text>
  <text x="442" y="140" class="oop-m" font-size="11.5" font-weight="700">}</text>

  <text x="426" y="182" class="oop-sub">本质：把另一个对象当属性字段装进自己体内干活</text>
  <text x="426" y="199" class="oop-sub">❌ 不能写 PayProcessor p = new MembershipService();</text>
</svg>
```

---

## 2. 放回日常 Spring / Java 代码里，一眼就能对上号

实际写后端代码时，`is-a` 和 `has-a` 天天都在一起配合：

```java
// ① is-a（implements）：WechatProcessor “是一个” PayProcessor → 可以向上转型
@Component
public class WechatProcessor implements PayProcessor { ... }

// ② has-a（成员变量组合）：MembershipService “有一个” PayProcessor → 靠 Spring DI 注入字段
@Service
public class MembershipService {
    private final PayProcessor payProcessor; // has-a：持有它来干活，但自己并不是 PayProcessor

    // 传参时同时用到了 is-a：实参 WechatProcessor 向上转型赋给形参 PayProcessor
    public MembershipService(PayProcessor payProcessor) {
        this.payProcessor = payProcessor;
    }
}
```

- **常见 `is-a` 场景**：
  - 集合声明：`List<Note> list = new ArrayList<>();`（见 [Java 集合、Stream 与多态速查](../速查/03-Java集合Stream与多态速查.md)）
  - Spring 多实现注入与 AOP 代理对象顶替原 Service（见 [Spring IoC 与 Bean 核心机制](../Spring/01-Spring-IoC扫盲：从手写new到Bean与ApplicationContext.md)）
- **常见 `has-a` 场景**：
  - `Controller` 持有 `Service`、`Service` 持有 `Mapper`、`Task` 持有 `Service` 和 `Mapper`——三层架构里靠字段注入协作的全是 `has-a`（组合）。

---

## 3. 一句话选型口诀

- 问自己：**A “是不是一种” B？** → 是，就用 `extends` / `implements`（`is-a`），可以 `B x = new A()`。
- 问自己：**A “只是要用到一个” B？** → 是，就在 A 里写属性字段 `private final B b;`（`has-a` 组合），**千万别为了复用代码去硬 `extends`**。
