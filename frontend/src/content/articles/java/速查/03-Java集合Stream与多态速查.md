# Java 集合、Stream 与多态速查

## 常用集合选型与方法速查

### 集合选型速查

| 集合 / 实现类 | 特点与复杂度 | 后端典型场景 | 避坑提醒 |
| :--- | :--- | :--- | :--- |
| `List` (`ArrayList`) | 有序、可重复；`get(i)` `O(1)`、`contains` `O(n)` | 分页列表、保序组装、取尾条拼游标 | 高频 `contains` 查存在请转 `HashSet` |
| `Set` (`HashSet`) | 去重、无序、无下标；`contains` 平均 `O(1)` | 作者 ID 去重、拉黑 / 点赞集合判断 | 不保证遍历顺序 |
| `LinkedHashSet` | 去重 + **保持插入顺序**；`contains` 平均 `O(1)` | 既要去重又要保留原顺序（如搜索历史） | 内存略高于 `HashSet` |
| `Map` (`HashMap`) | 键值映射；`get`/`put` 平均 `O(1)` | 批量回表按 ID 建索引再组装 VO | 遍历键值对用 `entrySet()` |
| `ArrayDeque` | 循环数组实现双端队列 / 栈；头尾 `O(1)` | BFS 层序遍历、任务队列、替代 `Stack` | **禁止插入 `null`** |
| `PriorityQueue` | 默认**小顶堆**；入/出堆 `O(log n)`，看顶 `O(1)` | 内存 Top K 筛选、定时任务调度 | **禁止插入 `null`**；大顶堆需传比较器 |

### 高频方法、参数与返回值速查

> **参数约定**：`e` = 元素（`E`）；`i` = 下标（`int`，从 `0` 起）；`c` = 集合（`Collection<? extends E>`）；`k`/`v`/`def` = 键（`K`）、值（`V`）、默认值（`V`）；`fn` = 键缺失时的造值函数 `k -> newV`（`Function<K, V>`）。

| 集合 | 方法与参数 | 返回值（正常 / 空或未命中） | 作用与必看坑点 |
| :--- | :--- | :--- | :--- |
| `List` | `add(E e)` | `boolean`（恒 `true`） | 末尾追加元素 |
| `List` | `get(int i)` / `getLast()` | `E`（越界或空表抛异常） | 按下标取 / 取最后一条拼游标（`getLast()` 需 **JDK 21+**，低版本用 `get(size() - 1)`） |
| `List` | `subList(int from, int to)` | `List<E>`（左闭右开 `[from, to)`） | **返回原列表视图**（改它会改原列表；独立副本需 `new ArrayList<>(...)`） |
| `List` | `contains(Object o)` / `indexOf(Object o)` | `boolean` / `int`（无为 `-1`） | 线性扫描 `O(n)` |
| `List` | `size()` / `isEmpty()` / `List.of(e...)` | `int` / `boolean` / 不可变 `List<E>` | `List.of()` **不许含 `null`、不可增删** |
| `Set` | `add(E e)` | `boolean`（新加 `true` / 已有 `false`） | 去重写入，可直接用返回值判重 |
| `Set` | `contains(Object o)` / `remove(Object o)` | `boolean`（命中 `true` / 未命中 `false`） | 平均 `O(1)` 判存在 / 删除 |
| `Set` | `addAll(Collection<? extends E> c)` | `boolean`（集合有变化 `true`） | 合并另一集合并自动去重 |
| `Set` | `Set.of(e...)` | 不可变 `Set<E>` | 游客空集短路用 `Set.of()`；**不许含 `null` 或重复元素** |
| `Map` | `put(K k, V v)` | `V / null`（返回**旧值**，首次插入返 `null`） | 写入或覆盖键值对 |
| `Map` | `get(Object k)` | `V / null`（无该键返 `null`） | 按键取对象，用前注意判 `null` |
| `Map` | `getOrDefault(Object k, V def)` | `V`（命中返原值 / 未命中返 `def`） | 计数常用 `getOrDefault(k, 0) + 1`（**不会**把 `def` 写进 Map） |
| `Map` | `computeIfAbsent(K k, k -> newV)` | `V`（已有返旧值 / 缺失则计算**写入并返回**） | 分组建桶神器：`map.computeIfAbsent(k, x -> new ArrayList<>()).add(v)` |
| `Map` | `containsKey(Object k)` / `remove(Object k)` | `boolean` / `V`（被删旧值或 `null`） | 判键存在 / 删除键 |
| `Map` | `entrySet()` / `keySet()` / `Map.of(...)` | `Set<Entry<K,V>>` / `Set<K>` / 不可变 `Map` | 遍历首选 `entrySet()`；`Map.of()` 键值均不许 `null` |
| `ArrayDeque` | 队列：`offerLast(E e)` / `pollFirst()` / `peekFirst()` | `boolean` / `E`（空返 `null`） / `E`（空返 `null`） | 队尾入、队头出/看；空队列安全返 `null` 不抛异常 |
| `ArrayDeque` | 栈：`push(E e)` / `pop()` / `peek()` | `void` / `E`（空抛异常） / `E`（空返 `null`） | 栈顶压入 / 弹出 / 查看；替代过时的 `Stack` |
| `PriorityQueue` | `offer(E e)` / `peek()` / `poll()` | `boolean` / `E`（空返 `null`） / `E`（空返 `null`） | 入堆 / 看堆顶 / 弹堆顶；大顶堆构造传 `(a, b) -> Integer.compare(b, a)` |

> **`Object` 参数隐形装箱坑（`101` vs `101L`）**：`contains(Object o)` / `remove(Object o)` / `map.get(Object k)` 收 `Object` 而非泛型 `E`/`K`，所以对 `Set<Long>` 写 `set.contains(101)` **编译不报错**，但 `101` 装箱成 `Integer` 与 `Long` 永不相等，会静默返回 `false`（`map.get(101)` 返 `null`）——传字面量或整型 ID 时务必写 `101L` / 转 `Long`。另外 `List<Integer>` 调 `remove(1)` 默认按**下标**删，按值删要写 `remove(Integer.valueOf(1))`。

## Stream 高频操作速查

> **参数约定**：`fn` = 转换函数（`A -> B`）；`pred` = 过滤断言（`T -> boolean`）；`Function.identity()` = 原样返回元素本身（等价 `x -> x`）；`(a, b) -> a` = key 冲突合并策略（保留先出现的 `a`）。

| 目的 | 写法 | 返回类型 | 注意事项 |
| :--- | :--- | :--- | :--- |
| `List<A>` → `List<B>` | `list.stream().map(this::toVO).toList()` | 不可变 `List<B>` | Java 16+ `.toList()` **不能 `add/remove`**；需可变列表用 `.collect(Collectors.toList())` |
| 过滤 | `list.stream().filter(Objects::nonNull).toList()` | 不可变 `List<T>` | 中间操作惰性执行，同一 Stream 只能消费一次 |
| 提取去重 `Set` | `list.stream().map(Note::getAuthorId).collect(Collectors.toSet())` | `Set<R>` | 需保序用 `Collectors.toCollection(LinkedHashSet::new)` |
| 列表转 `Map` | `list.stream().collect(Collectors.toMap(User::getId, Function.identity(), (a, b) -> a))` | `Map<K, V>` | **务必写第 3 参数**，否则重复 key 直接抛 `IllegalStateException` |
| 分组 | `list.stream().collect(Collectors.groupingBy(Comment::getParentId))` | `Map<K, List<T>>` | 评论树按父 ID 分组、话题封面分组（key 不能为 `null`） |
| 存在性判断 | `list.stream().anyMatch(x -> ...)` / `.allMatch(...)` | `boolean` | 短路求值，命中即停 |

## 多态声明速查（编译看左边，运行看右边）

| 需要的能力 | 左边声明最小接口 | 右边常见实现 |
| :--- | :--- | :--- |
| 顺序、下标、截取 | `List<T>` | `new ArrayList<>()` |
| 去重、存在判断 | `Set<T>` | `new HashSet<>()` / `new LinkedHashSet<>()` |
| 只做遍历或批量传参 | `Collection<T>` | 兼容 `List` 与 `Set` |
| 键值查找 | `Map<K, V>` | `new HashMap<>()` |

## 常用代码模板

```java
// 1. Row -> VO 一对一转换
List<SearchNoteVO> voList = rows.stream()
        .map(this::convertRowToVo)
        .toList();

// 2. 批量查回后按原 ID 列表恢复顺序（并自动过滤已删除记录）
Map<Long, Note> noteMap = noteMapper.selectBatchIds(noteIds).stream()
        .collect(Collectors.toMap(Note::getId, Function.identity(), (a, b) -> a));
List<Note> ordered = noteIds.stream()
        .map(noteMap::get)
        .filter(Objects::nonNull)
        .toList();

// 3. 批量查关联作者 + 游客空集短路
Set<Long> authorIds = ordered.stream().map(Note::getAuthorId).collect(Collectors.toSet());
Map<Long, User> userMap = authorIds.isEmpty() ? Map.of() : userMapper.selectBatchIds(authorIds).stream()
        .collect(Collectors.toMap(User::getId, Function.identity(), (a, b) -> a));
Set<Long> likedIds = me == null ? Set.of() : queryLikedIds(me, noteIds);
```

```java
// 4. 小顶堆保留 Top K 最大值（O(n log K)）
PriorityQueue<Integer> top = new PriorityQueue<>();
for (int score : scores) {
    if (top.size() < k) {
        top.offer(score);
    } else if (score > top.peek()) {
        top.poll();
        top.offer(score);
    }
}
```
