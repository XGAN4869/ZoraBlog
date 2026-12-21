# Java 集合、Stream 与多态速查

## 常用集合选型与方法速查

| 集合 / 实现类 | 特点与复杂度 | 常用方法 | 后端典型场景 |
| :--- | :--- | :--- | :--- |
| `List` (`ArrayList`) | 有序、可重复；`get(i)` `O(1)`、`contains` `O(n)` | `get(i)`、`getLast()`、`subList(from, to)`、`size()`、`isEmpty()` | 分页列表、取最后一条拼游标 |
| `Set` (`HashSet`) | 去重、无下标；`contains` 平均 `O(1)` | `add(e)`、`contains(e)`、`addAll(c)`、`Set.of()` | 作者 ID 去重、拉黑/点赞集合判断 |
| `LinkedHashSet` | 去重且保持插入顺序 | 同 `Set` | 需要按原顺序去重 |
| `Map` (`HashMap`) | 键值映射；`get`/`put` 平均 `O(1)` | `get(k)`、`getOrDefault(k, def)`、`computeIfAbsent(k, fn)` | 批量查回按 ID 建索引再组装 |
| `ArrayDeque` | 循环数组实现双端队列/栈 | 队列 `offerLast`/`pollFirst`；栈 `push`/`pop` | BFS 层序遍历、任务队列 |
| `PriorityQueue` | 默认小顶堆；调整 `O(log n)` | `offer(e)`、`peek()`、`poll()` | 内存 Top K 筛选 |

## Stream 高频操作速查

| 目的 | 写法 | 注意事项 |
| :--- | :--- | :--- |
| `List<A>` → `List<B>` | `list.stream().map(this::toVO).toList()` | Java 16+ `.toList()` 返回**不可变列表**，不能 `add/remove` |
| 过滤 | `list.stream().filter(Objects::nonNull).toList()` | 中间操作惰性执行，同一 Stream 只能消费一次 |
| 提取去重 `Set` | `list.stream().map(Note::getAuthorId).collect(Collectors.toSet())` | 需保序用 `Collectors.toCollection(LinkedHashSet::new)` |
| 列表转 `Map<K, V>` | `list.stream().collect(Collectors.toMap(User::getId, Function.identity(), (a, b) -> a))` | **务必写第 3 参数**，否则重复 key 直接抛异常 |
| 分组 `Map<K, List<V>>` | `list.stream().collect(Collectors.groupingBy(Comment::getParentId))` | 评论树按父 ID 分组、话题封面分组 |
| 存在性判断 | `list.stream().anyMatch(x -> ...)` / `.allMatch(...)` | 短路返回 `boolean` |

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
