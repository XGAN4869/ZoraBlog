# Java 基础、集合与 HashMap 底层必看

面试问 Java 基础很少考死背 API，考的是两件事：你能不能看懂代码为什么这么声明（多态与最小接口），以及遇到具体业务时能不能选对数据结构并讲清底层代价。

## 向上转型与多态：编译看左边，运行看右边

看到 `List<Note> list = new ArrayList<>();`，别只记成「规范写法」，拆开看编译期和运行期各干了什么：

- **编译期看左边（声明类型）**：编译器只允许调用 `List` 接口里的方法，刻意隐藏 `ArrayList` 独有方法（如 `ensureCapacity`）。万一将来把右边换成 `LinkedList`，调用方代码不会崩溃。
- **运行期看右边（实际对象）**：JVM 按内存里真实的 `ArrayList` 对象动态分派重写方法。

**落地抓手（最小接口原则）**：声明变量和方法入参时，左边卡在**满足业务需求的最小接口**——要顺序和下标用 `List`，要唯一性和存在判断用 `Set`，只要遍历用 `Collection`；这样以后把 `SearchServiceImpl` 换成 `EsSearchServiceImpl`，或把 `HashSet` 换成 `LinkedHashSet`，调用方零改动。注意 `selectList` 返回 `List<T>`，不能直接改左边为 `Set`，必须显式 `.stream()` 转换。

## 后端常用集合与数据结构选型

一页信息流组装往往同时用到三种集合：推荐顺序是 `List<Long>` `[42, 17, 35]`，数据库批量查回却按 `[17, 35, 42]` 排。先建成 `Map<Long, Note>`，再沿原 `List` 逐个 `map.get(id)` 就能**同时恢复原顺序并过滤已删除记录**；收集作者 ID 用 `Set` 去重减少 `IN` 查询体积，查点赞状态用 `Set.contains(id)` 把逐张扫列表的 `O(n * m)` 降到平均 `O(m + n)`（代价是额外哈希表空间）。

| 结构 | 一句话抓住核心 | 后端高频用途与边界 |
| :--- | :--- | :--- |
| `ArrayList` (`List`) | 连续数组存引用，按首地址 + `i * 槽宽` `O(1)` 定位 | 分页列表、保序组装；按值搜索 `O(n)`，中间插删要搬运元素 |
| `HashSet` / `HashMap` | 哈希散列分桶，平均 `O(1)` 查重/键值映射 | 去重 ID、拉黑/点赞判断、`id -> Entity` 映射；`LinkedHashSet` 保插入序 |
| `ArrayDeque` | 循环数组实现 FIFO 队列或 LIFO 栈，队首出队免搬移 | 任务队列、BFS 层序遍历（如找两跳关注人，入队前先用 `Set` 标已访问防成环） |
| `PriorityQueue`（小顶堆） | 数组存完全二叉树，父 `<=` 子，堆顶永远最小，调整 `O(log n)` | 内存取 Top K（堆满后只收比堆顶大的项，总耗时 `O(n log K)`）；若 DB 有有序索引应优先让 DB 算 |
| 有向图 / 树 | 关注是带方向边 `(user_id -> follow_user_id)`；评论按 `parent_id` 分组 | 互关 = 我的关注交集我的粉丝；图查询方向不同需要两套相反列顺序的联合索引 |

## HashMap 核心两连问：`2^n` 容量与扰动运算

OpenJDK 8 中定位桶位只有两行核心运算：

```java
int hash = (key == null) ? 0 : (h = key.hashCode()) ^ (h >>> 16);
int index = (length - 1) & hash;
```

### 1. 数组长度为什么必须是 2 的幂（`2^n`）？

```svg
<svg viewBox="0 0 740 245" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="HashMap 数组长度 16 与 17 的位掩码对比">
  <style>
    .t { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--foreground); }
    .m { font-family: var(--mono); fill: var(--foreground); }
    .sub { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--muted-foreground); font-size: 13px; }
    .card { fill: var(--secondary); stroke: var(--border); stroke-width: 1.2; rx: 10; }
    .bit-ok { fill: var(--accent); stroke: var(--primary); stroke-width: 1.2; rx: 5; }
    .bit-zero { fill: var(--card); stroke: var(--border); stroke-width: 1.2; rx: 5; }
  </style>

  <!-- Left: length = 16 -->
  <rect x="12" y="14" width="346" height="218" class="card" />
  <text x="30" y="44" class="t" font-size="16" font-weight="650">length = 16 (2⁴) → 掩码 15</text>
  <text x="30" y="68" class="sub">低 4 位全为 1，按位与 &amp; 保留全部低位变化</text>

  <g transform="translate(30, 86)">
    <rect x="0" y="0" width="34" height="36" class="bit-zero"/><text x="17" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="38" y="0" width="34" height="36" class="bit-zero"/><text x="55" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="76" y="0" width="34" height="36" class="bit-zero"/><text x="93" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="114" y="0" width="34" height="36" class="bit-zero"/><text x="131" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="160" y="0" width="34" height="36" class="bit-ok"/><text x="177" y="23" text-anchor="middle" class="m" font-size="15" font-weight="700">1</text>
    <rect x="198" y="0" width="34" height="36" class="bit-ok"/><text x="215" y="23" text-anchor="middle" class="m" font-size="15" font-weight="700">1</text>
    <rect x="236" y="0" width="34" height="36" class="bit-ok"/><text x="253" y="23" text-anchor="middle" class="m" font-size="15" font-weight="700">1</text>
    <rect x="274" y="0" width="34" height="36" class="bit-ok"/><text x="291" y="23" text-anchor="middle" class="m" font-size="15" font-weight="700">1</text>
  </g>
  <text x="30" y="156" class="t" font-size="14" font-weight="600">结果范围：0, 1, 2, ..., 15（16 个桶全部可达）</text>
  <text x="30" y="184" class="sub">等价于 hash % 16，但位运算更快且分布均匀</text>
  <text x="30" y="208" class="sub">配合 h ^ (h &gt;&gt;&gt; 16) 把高 16 位差异混入低 4 位</text>

  <!-- Right: length = 17 -->
  <rect x="382" y="14" width="346" height="218" class="card" />
  <text x="400" y="44" class="t" font-size="16" font-weight="650">length = 17 (反例) → 掩码 16</text>
  <text x="400" y="68" class="sub">低 4 位全为 0，与任何 hash 做 &amp; 都会清零</text>

  <g transform="translate(400, 86)">
    <rect x="0" y="0" width="34" height="36" class="bit-zero"/><text x="17" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="38" y="0" width="34" height="36" class="bit-zero"/><text x="55" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="76" y="0" width="34" height="36" class="bit-zero"/><text x="93" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="114" y="0" width="34" height="36" class="bit-ok"/><text x="131" y="23" text-anchor="middle" class="m" font-size="15" font-weight="700">1</text>
    <rect x="160" y="0" width="34" height="36" class="bit-zero"/><text x="177" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="198" y="0" width="34" height="36" class="bit-zero"/><text x="215" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="236" y="0" width="34" height="36" class="bit-zero"/><text x="253" y="23" text-anchor="middle" class="m" font-size="15">0</text>
    <rect x="274" y="0" width="34" height="36" class="bit-zero"/><text x="291" y="23" text-anchor="middle" class="m" font-size="15">0</text>
  </g>
  <text x="400" y="156" class="t" font-size="14" font-weight="600">结果只有：0 和 16（1 ~ 15 号桶永久废弃！）</text>
  <text x="400" y="184" class="sub">15 个桶完全浪费，所有元素挤进 2 个桶导致碰撞爆炸</text>
</svg>
```

用 `16` 和 `17` 对比就能一眼看穿：
- 数组下标范围是 `0 ~ length - 1`。当 `length = 16`（$2^4$）时，`16 - 1 = 15`，二进制是 `0000 1111`——**低位连续全 1、高位全 0**。做按位与 `&` 等价于对 `16` 取模，既不会越界，又能让 `0 ~ 15` 每个桶位都被均匀命中。
- 如果条件改成 `length = 17`，`17 - 1 = 16`，二进制是 `0001 0000`。无论 `hash` 是什么，`(17 - 1) & hash` 的结果**永远只有 `0` 和 `16`**，中间 `1 ~ 15` 号桶彻底废弃，碰撞率瞬间爆炸。

### 2. 为什么要做 `h ^ (h >>> 16)`（高 16 位右移异或）？

当表还不大（比如 `length = 16`）时，掩码 `0000 1111` **只看 `hash` 的低 4 位**，高 28 位的差异会被直接丢弃。如果一批键的 `hashCode()` 低位相同、只有高位不同，就会全部撞进同一个桶。

- `h >>> 16`（无符号右移）把高 16 位搬下来对齐低 16 位。
- 选用异或 `^` 是因为它同时满足「`x ^ 0 = x`（高位全 0 时完整保留原本分散的低位）」和「`x ^ 1 = ~x`（高位有差异时翻转注入低位）」，不像 `&` 偏向 0 或 `|` 偏向 1。
- **边界认知**：扰动运算不能突破桶数本身的信息上限（16 个桶下标依然只表达 4 位信息），它是在一次移位 + 一次异或的极低成本下，尽量减少「忽略高位差异」带来的碰撞。

### 3. 找桶之后的完整认键链路

```text
key.hashCode() -> h ^ (h >>> 16) -> (n - 1) & hash 定位桶
   |
   +--> 桶内逐节点比对: 先比扰动后 hash -> 相同再比引用 == -> 不同才调 equals()
```

这也是「重写 `equals()` 必须重写 `hashCode()`」的直接原因：两个逻辑相等的对象若 `hashCode()` 不同，连同一个桶都进不去，根本走不到 `equals()`。
