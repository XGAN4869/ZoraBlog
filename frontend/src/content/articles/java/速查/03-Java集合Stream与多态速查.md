# Java 集合、Stream 与多态速查

> 一句话结论：存数据就两条线——**单个元素往里放用 `Collection`，按“键 → 值”成对放用 `Map`**；写代码时**左边写接口定用法，右边 `new` 类定底层怎么存**。

---

## 一、模块归属与继承 / 实现关系图

集合和 Stream 都属于 JDK 内置的 **`java.base`** 模块（无需引任何依赖）：

- **`java.lang`**：`Iterable`（最顶层可遍历接口，支持增强 `for` 循环）
- **`java.util`**：`Collection`、`List`、`Set`、`Queue`、`Deque`、`Map` 及常用实现类
- **`java.util.concurrent`**：`ConcurrentHashMap`（并发安全版 `Map`）
- **`java.util.stream`**：`Stream`、`Collectors`（流式处理 API）

```svg
<svg viewBox="0 0 800 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Java 集合框架继承与实现关系图">
  <defs>
    <marker id="arrow-ext" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M1 1 L11 6 L1 11 Z" fill="var(--card)" stroke="var(--primary)" stroke-width="1.4" />
    </marker>
    <marker id="arrow-imp" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M1 1 L11 6 L1 11 Z" fill="var(--card)" stroke="var(--muted-foreground)" stroke-width="1.4" />
    </marker>
  </defs>
  <style>
    .t { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--foreground); }
    .m { font-family: var(--mono); fill: var(--foreground); }
    .sub { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--muted-foreground); font-size: 11.5px; }
    .panel { fill: var(--secondary); stroke: var(--border); stroke-width: 1.2; rx: 12; }
    .iface { fill: var(--accent); stroke: var(--primary); stroke-width: 1.4; rx: 8; }
    .impl { fill: var(--card); stroke: var(--border); stroke-width: 1.2; rx: 7; }
    .ext { stroke: var(--primary); stroke-width: 1.5; fill: none; marker-end: url(#arrow-ext); }
    .ext-line { stroke: var(--primary); stroke-width: 1.5; fill: none; }
    .imp { stroke: var(--muted-foreground); stroke-width: 1.4; stroke-dasharray: 5 4; fill: none; marker-end: url(#arrow-imp); }
  </style>

  <!-- Legend Bar -->
  <text x="16" y="26" class="m" font-size="12" font-weight="600">模块：java.base</text>
  <rect x="442" y="13" width="16" height="14" class="iface" />
  <text x="464" y="25" class="sub">接口</text>
  <rect x="504" y="13" width="16" height="14" class="impl" />
  <text x="526" y="25" class="sub">实现类</text>
  <line x1="576" y1="20" x2="614" y2="20" class="ext" />
  <text x="620" y="25" class="sub">extends 继承</text>
  <line x1="702" y1="20" x2="740" y2="20" class="imp" />
  <text x="746" y="25" class="sub">implements</text>

  <!-- Left Panel: Collection Branch -->
  <rect x="12" y="42" width="538" height="416" class="panel" />
  <text x="26" y="64" class="sub">① 单列集合（java.lang / java.util）</text>

  <!-- Iterable -->
  <rect x="196" y="54" width="170" height="36" class="iface" />
  <text x="281" y="77" text-anchor="middle" class="m" font-size="13.5" font-weight="700">Iterable&lt;E&gt;</text>

  <!-- Collection extends Iterable -->
  <path d="M281 114 L281 91" class="ext" />
  <rect x="186" y="114" width="190" height="38" class="iface" />
  <text x="281" y="138" text-anchor="middle" class="m" font-size="14" font-weight="700">Collection&lt;E&gt;</text>

  <!-- List / Set / Queue extends Collection -->
  <path d="M98 190 L98 171 L456 171 L456 190" class="ext-line" />
  <path d="M281 190 L281 153" class="ext" />

  <!-- List Branch -->
  <rect x="34" y="190" width="128" height="40" class="iface" />
  <text x="98" y="209" text-anchor="middle" class="m" font-size="13.5" font-weight="700">List&lt;E&gt;</text>
  <text x="98" y="224" text-anchor="middle" class="sub">有序 · 可重复</text>

  <path d="M98 264 L98 231" class="imp" />
  <rect x="34" y="264" width="128" height="44" class="impl" />
  <text x="98" y="284" text-anchor="middle" class="m" font-size="13" font-weight="600">ArrayList ★</text>
  <text x="98" y="300" text-anchor="middle" class="sub">动态数组</text>

  <path d="M34 360 L22 360 L22 210 L33 210" class="imp" />
  <rect x="34" y="336" width="128" height="48" class="impl" />
  <text x="98" y="356" text-anchor="middle" class="m" font-size="13" font-weight="600">LinkedList</text>
  <text x="98" y="373" text-anchor="middle" class="sub">双向链表（也实现 Deque）</text>

  <!-- Set Branch -->
  <rect x="217" y="190" width="128" height="40" class="iface" />
  <text x="281" y="209" text-anchor="middle" class="m" font-size="13.5" font-weight="700">Set&lt;E&gt;</text>
  <text x="281" y="224" text-anchor="middle" class="sub">不可重复</text>

  <path d="M281 264 L281 231" class="imp" />
  <rect x="217" y="264" width="128" height="44" class="impl" />
  <text x="281" y="284" text-anchor="middle" class="m" font-size="13" font-weight="600">HashSet ★</text>
  <text x="281" y="300" text-anchor="middle" class="sub">哈希表 · 无序</text>

  <path d="M281 336 L281 309" class="ext" />
  <rect x="217" y="336" width="128" height="44" class="impl" />
  <text x="281" y="356" text-anchor="middle" class="m" font-size="13" font-weight="600">LinkedHashSet</text>
  <text x="281" y="372" text-anchor="middle" class="sub">继承 HashSet · 保序</text>

  <path d="M345 422 L362 422 L362 210 L346 210" class="imp" />
  <rect x="217" y="400" width="128" height="44" class="impl" />
  <text x="281" y="420" text-anchor="middle" class="m" font-size="13" font-weight="600">TreeSet</text>
  <text x="281" y="436" text-anchor="middle" class="sub">红黑树 · 自动排序</text>

  <!-- Queue / Deque Branch -->
  <rect x="392" y="190" width="128" height="40" class="iface" />
  <text x="456" y="209" text-anchor="middle" class="m" font-size="13.5" font-weight="700">Queue&lt;E&gt;</text>
  <text x="456" y="224" text-anchor="middle" class="sub">队列</text>

  <path d="M456 264 L456 231" class="ext" />
  <rect x="392" y="264" width="128" height="40" class="iface" />
  <text x="456" y="283" text-anchor="middle" class="m" font-size="13.5" font-weight="700">Deque&lt;E&gt;</text>
  <text x="456" y="298" text-anchor="middle" class="sub">双端队列 / 栈</text>

  <path d="M456 336 L456 305" class="imp" />
  <rect x="392" y="336" width="128" height="44" class="impl" />
  <text x="456" y="356" text-anchor="middle" class="m" font-size="13" font-weight="600">ArrayDeque ★</text>
  <text x="456" y="372" text-anchor="middle" class="sub">循环数组 · 队列/栈</text>

  <path d="M520 422 L536 422 L536 210 L521 210" class="imp" />
  <rect x="392" y="400" width="128" height="44" class="impl" />
  <text x="456" y="420" text-anchor="middle" class="m" font-size="13" font-weight="600">PriorityQueue</text>
  <text x="456" y="436" text-anchor="middle" class="sub">二叉堆 · 优先级队列</text>

  <!-- Right Panel: Map Branch -->
  <rect x="564" y="42" width="224" height="416" class="panel" />
  <text x="578" y="64" class="sub">② 双列映射（独立于 Collection）</text>

  <rect x="594" y="114" width="164" height="40" class="iface" />
  <text x="676" y="133" text-anchor="middle" class="m" font-size="14" font-weight="700">Map&lt;K, V&gt;</text>
  <text x="676" y="148" text-anchor="middle" class="sub">键 → 值（不继承 Collection）</text>

  <path d="M676 190 L676 155" class="imp" />
  <rect x="594" y="190" width="164" height="44" class="impl" />
  <text x="676" y="210" text-anchor="middle" class="m" font-size="13" font-weight="600">HashMap ★</text>
  <text x="676" y="226" text-anchor="middle" class="sub">哈希表 · 默认首选</text>

  <path d="M676 264 L676 235" class="ext" />
  <rect x="594" y="264" width="164" height="44" class="impl" />
  <text x="676" y="284" text-anchor="middle" class="m" font-size="13" font-weight="600">LinkedHashMap</text>
  <text x="676" y="300" text-anchor="middle" class="sub">继承 HashMap · 保序 / LRU</text>

  <path d="M758 358 L774 358 L774 134 L759 134" class="imp" />
  <rect x="594" y="336" width="164" height="44" class="impl" />
  <text x="676" y="356" text-anchor="middle" class="m" font-size="13" font-weight="600">TreeMap</text>
  <text x="676" y="372" text-anchor="middle" class="sub">红黑树 · 按 Key 排序</text>

  <path d="M594 422 L578 422 L578 134 L593 134" class="imp" />
  <rect x="594" y="400" width="164" height="44" class="impl" />
  <text x="676" y="420" text-anchor="middle" class="m" font-size="12.5" font-weight="600">ConcurrentHashMap</text>
  <text x="676" y="436" text-anchor="middle" class="sub">java.util.concurrent · 并发安全</text>
</svg>
```

> **`Map` 和 `Collection` 的关系**：`Map` 不继承 `Collection`，想对 `Map` 遍历或用 Stream，先转成它的三个视图：`keySet()`（`Set<K>`）、`values()`（`Collection<V>`）、`entrySet()`（`Set<Map.Entry<K, V>>`）。

---

## 二、怎么选？直接看结论

> **写代码重点（`.stream().collect(...)` 默认用的就是下表打 ★ 的实现）**：不是不用 `new`，而是 `Collectors` 源码替你 `new` 好了：
>
> - `Collectors.toList()` → 底层 `new ArrayList<>()`（注：JDK 16+ `.toList()` 返回不可变列表，不是 `ArrayList`）
> - `Collectors.toSet()` → 底层 `new HashSet<>()`
> - `Collectors.toMap(...)` / `Collectors.groupingBy(...)` → 底层都是 `new HashMap<>()`
>
> 只有想换成非默认实现（如 `LinkedHashSet`、`LinkedHashMap`）时，才需要自己显式指定。
> **`toMap` 两个必避报错**：① **重复 `key` 报错**（同一个 `key` 对应了多个 `value` 时，两参 `toMap` 不知道留谁会直接抛 `IllegalStateException`；注意不同 `key` 允许相同的 `value`——务必顺手加第 3 参数 `(a, b) -> a` 留旧值或 `(a, b) -> b` 留新值）；② **`value` 为 `null` 直接抛 NPE**。

| 接口 | 实现类 | 底层结构 | 直接结论 |
| :--- | :--- | :--- | :--- |
| `List` | `ArrayList` ★ | 动态数组 | **有序列表默认首选**，按索引取 `O(1)`，允许重复 |
| ^ | `LinkedList` | 双向链表 | 随机访问 `O(n)`、占内存，日常基本不用 |
| `Set` | `HashSet` ★ | 底层就是 `HashMap` | **去重 / 查在不在默认首选**，平均 `O(1)`，无序 |
| ^ | `LinkedHashSet` | 哈希表 + 双向链表 | 既要去重、又要保留插入顺序时用 |
| ^ | `TreeSet` | 红黑树 | 需要按元素大小自动排序 / 范围查找时用，`O(log n)` |
| `Queue` / `Deque` | `ArrayDeque` ★ | 循环数组 | **队列（FIFO）和栈（LIFO）首选**，替代老旧 `Stack` 和 `LinkedList` |
| ^ | `PriorityQueue` | 二叉堆（默认小顶堆） | 每次都要快速取最小 / 最大值（如 Top K）时用，`O(log n)` |
| `Map` | `HashMap` ★ | 数组 + 链表 / 红黑树 | **键值映射默认首选**，平均 `O(1)`，无序，允许 1 个 `null` key |
| ^ | `LinkedHashMap` | `HashMap` + 双向链表 | 需要保留插入顺序 / 访问顺序（如 LRU）时用 |
| ^ | `TreeMap` | 红黑树 | 需要按 Key 自动排序 / 区间查询时用，`O(log n)` |
| ^ | `ConcurrentHashMap` | 桶级 CAS + `synchronized` | **多线程共享 Map 必选**，key 和 value 都不能为 `null` |

---

## 三、多态写法（为什么左写接口、右 `new` 类）

`List<Note> list = new ArrayList<>();` —— 记 3 条结论：
- **编译看左边，运行看右边**：左边定能调的方法，右边定底层数据结构；换实现（如 `HashSet` → `LinkedHashSet`）只改右边一个词。
- **入参按需写宽**：只遍历写 `Collection<T>`，要顺序下标写 `List<T>`，要去重判存写 `Set<T>`。
- **兄弟接口不能互接**：方法返回 `List` 时，不能把左边直接改成 `Set`，必须手动转。

---

## 四、高频易忘 API、避坑与 `null` 速查

### 高频易忘 API（略过 `add` / `get` / `put` 等基础操作）

| 容器 | 必记写法 | 一句话用途 |
| :--- | :--- | :--- |
| `Collection` | `removeIf(pred)` | 按条件安全删除（替代增强 `for` 里 `remove`） |
| `List` | `subList(0, 10)` / `List.of()` | `subList` 是原列表视图（独立副本包 `new ArrayList<>(...)`）；`List.of()` 造不可变列表 |
| `Set` | `add(e)` / `retainAll(other)` | `add` 首次返回 `true`、重复返回 `false`；`retainAll` 求交集 |
| `Deque` | 队列 `offerLast`/`pollFirst`；栈 `push`/`pop` | 空队列 `poll`/`peek` 返回 `null` 不抛异常 |
| `Map` | `getOrDefault(k, 0)` / `merge(k, 1, Integer::sum)` | 计数神器 |
| ^ | `computeIfAbsent(k, x -> new ArrayList<>()).add(v)` | 不存在自动建桶并追加元素（手动分组） |
| ^ | `for (var e : map.entrySet())` | 同时拿 key 和 value 的标准遍历 |

### 4 个必避坑

1. **`101` 与 `101L` 混用**：`Set<Long>.contains(101)` / `Map<Long, V>.get(101)` 编译不报错，但 `Integer != Long`，静默返回 `false`/`null`，务必写 `101L`。
2. **`List<Integer>` 删元素**：`remove(1)` 按下标删；删数值 `1` 必须写 `remove(Integer.valueOf(1))`。
3. **只读集合不可改**：`List.of()`、`Set.of()`、`Map.of()`、`stream().toList()` 调 `add`/`remove` 直接抛 `UnsupportedOperationException`。
4. **增强 `for` 直接删报错**：遍历时调 `list.remove(x)` 抛 `ConcurrentModificationException`，改用 `list.removeIf(...)`。

### `null` 行为速查（哪些直接炸 NPE）

| 规则 | 涉及容器 / 方法 | 关键说明 |
| :--- | :--- | :--- |
| **允许 `null`** | `ArrayList` / `LinkedList`、`HashSet` / `LinkedHashSet`、`HashMap` / `LinkedHashMap`、`stream().toList()` | `HashSet` / `HashMap` 最多 1 个 `null` key（进 0 号桶），`HashMap` 允许多个 `null` value |
| **禁止 `null`** | `TreeSet`、`TreeMap`（禁 key）、`ArrayDeque`、`PriorityQueue`、`ConcurrentHashMap`（全禁）、`List/Set/Map.of` | 要排序比较、队空语义冲突、并发判空或不可变工厂强制校验 |
| **Stream 高发 NPE** | `Collectors.toMap(k, v)`（**value 禁 `null`**） | 如 `toMap(User::getId, User::getPhone)` 遇 `phone == null` 炸 NPE → 改存整个对象 `Function.identity()` 或用 `for` 循环 `put` |
| ^ | `Collectors.groupingBy(k)`（**key 禁 `null`**） | 如 `groupingBy(Comment::getParentId)` 遇 `null` 炸 NPE → 先 `.filter` 或建表设 `NOT NULL DEFAULT 0`（见 [后端字段 Null 与默认值设计规约](13-后端字段Null与默认值设计规约.md)） |

---

## 五、Stream 速查（`java.base` → `java.util.stream`）

核心铁律：**`集合.stream()` → 惰性中间操作（`filter`/`map`）→ 终止操作（`toList`/`collect`）**；不改原集合，每个流只能消费一次。

| 用途 | 直接写法 | 返回类型与要点 |
| :--- | :--- | :--- |
| **改形状（1 变 1）** | `users.stream().map(User::getId).toList()` | `List<Long>`（**不是 Map**，只是方法名叫 `map`；JDK 16+ `.toList()` 不可改） |
| **过滤 / 去重** | `.filter(Objects::nonNull)` / `.collect(Collectors.toSet())` | 保序去重换 `Collectors.toCollection(LinkedHashSet::new)` |
| **一对一查表** | `.collect(Collectors.toMap(User::getId, Function.identity(), (a, b) -> a))` | `Map<Long, User>`（1 个 key → 1 个对象；必写第 3 参防重复 key 报错） |
| **一对多分组** | `.collect(Collectors.groupingBy(Comment::getParentId))` | `Map<Long, List<Comment>>`（1 个 key → 一组 `List`） |
| **快速判断** | `.anyMatch(...)` / `.allMatch(...)` | `boolean`，短路求值，确定结果立刻停止 |

> **`Function.identity()`**：等价于 `u -> u`，即原样返回当前元素本身（在 `toMap` 里把 `User` 自己当 value）。
> **Stream vs `for` 循环**：一行能写完的提取、过滤、转 `Map`、分组用 Stream；多字段拼 VO、复杂判空直接写普通 `for` 循环更清楚。
