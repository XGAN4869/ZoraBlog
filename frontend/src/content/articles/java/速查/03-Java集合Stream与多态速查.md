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
> - 想换成 `LinkedHashSet`、`LinkedHashMap` 等非默认实现时，才需要自己指定。
> - **`toMap` 两个常见报错**：
>   1. **key 重复会报错**：比如列表里出现两个相同的 key，只写 2 个参数时 Java 不知道该留谁，直接报错；加上第 3 个参数 `(a, b) -> a` 表示“留先来的”（`(a, b) -> b` 表示留后来的）。
>   2. **value 为 `null` 会报错**：直接空指针（NPE）。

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

## 四、日常高频 API 与避坑

### 真正高频的 5 个写法

| 写法 | 一句话用途 |
| :--- | :--- |
| `List.of()` / `Set.of()` / `Map.of()` | 查无数据或游客态直接返回不可变空集合 |
| `list.subList(0, size)` | 截取前 N 条（如多查 1 条判断 `hasMore` 后裁掉最后一条；它是原列表视图，要独立副本包 `new ArrayList<>(...)`） |
| `set.contains(id)` | 平均 `O(1)` 判断在不在（点赞、拉黑判断） |
| `list.removeIf(x -> ...)` | 按条件安全删除（替代遍历里直接 `remove`） |
| `map.computeIfAbsent(k, key -> new ArrayList<>()).add(v)` | `Map` 分组写法：常用于组装评论区嵌套字段（如把二级回复按楼层分组后嵌入一级评论），key 缺失时自动建空列表并写入 Map |

### `Map.computeIfAbsent` 分组写法（常用于组装嵌套结构）

语法：`map.computeIfAbsent(key, key -> 默认值生成逻辑)`，把**「判空 → 新建 → 放入 Map → 取出」**四步合成一行，**常用于组装评论区楼中楼、菜单树等一对多嵌套字段**（例如先把所有二级评论按所属一级评论 `rootId` 分组，再嵌入到对应的一级评论下）：

```java
// 1. 先把所有二级回复按一级评论 ID（rootId）分组
Map<Long, List<CommentVO>> replyMap = new HashMap<>();
for (Comment reply : replies) {
    replyMap
        .computeIfAbsent(reply.getRootId(), key -> new ArrayList<>())
        .add(toVO(reply));
}

// 2. 再把各楼层的二级回复嵌入对应的一级评论（无回复时给空列表）
for (CommentVO root : rootComments) {
    root.setReplies(replyMap.getOrDefault(root.getId(), List.of()));
}
```

**执行分两步**：
1. **查 `key`**：去 `replyMap` 里找 `reply.getRootId()` 是否存在（且值不为 `null`）：
   - **不存在**：执行后面的 Lambda `key -> new ArrayList<>()`，新建一个空 `List`，自动 `put` 进 `replyMap` 后返回它；
   - **已存在**：直接返回 `replyMap` 里原本的那个 `List`（不会重新创建）。
2. **加元素**：链式调用 `.add(toVO(reply))`，把转好的 `CommentVO` 塞进返回的 `List` 中。

**等价的传统 `if-else` 写法**：

```java
for (Comment reply : replies) {
    Long rootId = reply.getRootId();
    List<CommentVO> list = replyMap.get(rootId);
    if (list == null) {
        list = new ArrayList<>();
        replyMap.put(rootId, list);
    }
    list.add(toVO(reply));
}
```

### 常见避坑

- **只读集合不可修改**：`List.of()`、`Set.of()`、`Map.of()`、`stream().toList()` 调 `add`/`remove` 直接报错。
- **遍历删元素**：增强 `for` 里直接 `remove` 会报错，改用 `list.removeIf(...)`。
- **`null` 雷区**：`Collectors.toMap` 的 value 和 `groupingBy` 的 key 不能为 `null`。平时建表**大部分数字列（如 `parent_id`、计数、状态）都会写 `NOT NULL DEFAULT 0` 替代 `null`**，所以很少撞坑；**不会写 `0`、必须留 `null` 的只有两类**：① 还没发生的时间（如 `pay_time`、`cancel_time`）；② 加了 `UNIQUE KEY` 的可选字段（如 `phone`、`openid`）（详见 [后端字段 Null 与默认值设计规约](13-后端字段Null与默认值设计规约.md)）。

---

## 五、Stream 速查（`java.base` → `java.util.stream`）

结构：**`集合.stream()` → 中间操作（惰性）→ 终止操作（触发遍历）**；不改原集合，每个流只能消费一次。

| 阶段 | 方法 | 典型写法 | 结果 / 要点 |
| :--- | :--- | :--- | :--- |
| **中间操作** | `filter()` | `.filter(Objects::nonNull)` | 按条件筛选，不改元素类型 |
| ^ | `map()` | `.map(User::getId)` | 转换每个元素（如 `User → Long`，**不是转 `Map`**） |
| **终止：收集** | `toList()` | `.toList()` | `List<T>`（不可改；需修改换 `Collectors.toList()`） |
| ^ | `toSet()` | `.collect(Collectors.toSet())` | `Set<T>`（去重；保序换 `Collectors.toCollection(LinkedHashSet::new)`） |
| ^ | `toMap()` | `.collect(Collectors.toMap(User::getId, Function.identity(), (a, b) -> a))` | `Map<Long, User>`（必写第 3 参防重复 key 报错） |
| ^ | `groupingBy()` | `.collect(Collectors.groupingBy(Comment::getParentId))` | `Map<Long, List<Comment>>`（按字段分组） |
| ^ | `groupingBy()` + `counting()` | `.collect(Collectors.groupingBy(Comment::getParentId, Collectors.counting()))` | `Map<Long, Long>`（分组计数） |
| **终止：判断** | `anyMatch()` / `allMatch()` | `.anyMatch(x -> x > 0)` | `boolean`（短路求值，确定即停） |

> - **一个键对应一个对象，优先考虑 `toMap()`；一个键对应一组对象，优先考虑 `groupingBy()`。**
> - **`Function.identity()`**：等价于 `u -> u`，即原样返回当前元素本身（在 `toMap` 里把 `User` 自己当 value）。
> - **Stream vs `for` 循环**：一行提取、过滤、转 `Map`、分组用 Stream；多字段拼 VO、复杂判空直接写普通 `for` 循环。

### 遇到重复 Key 怎么办？

假设用户 `101` 发了两条评论（`101 → 评论 A`、`101 → 评论 C`），按 `userId` 收集时有 3 种处理方式：

1. **只要去重后的 ID**：
```java
List<Long> userIds = comments.stream().map(Comment::getUserId).distinct().toList();
// 结果：[101]（注意：别直接对对象 distinct()，那是按 equals/hashCode 比整个对象）
```

2. **每个用户只留 1 条（`toMap` 加第 3 个参数）**：
```java
Map<Long, Comment> map = comments.stream()
        .collect(Collectors.toMap(Comment::getUserId, Function.identity(), (oldVal, newVal) -> oldVal));
// 结果：101 → 评论 A（不写第 3 个参数会直接报重复键异常；写 newVal 则留后来的）
```

3. **保留每个用户的全部评论（`groupingBy`）**：
```java
Map<Long, List<Comment>> map = comments.stream()
        .collect(Collectors.groupingBy(Comment::getUserId));
// 结果：101 → [评论 A, 评论 C]
```
