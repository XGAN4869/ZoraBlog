# Java 集合、Stream 与多态速查

首页有三篇笔记，作者 ID 依次是 `[7, 9, 7]`。现在要给每篇笔记补上昵称。

> [!question]- 查作者之前，第二个 7 能删吗？
>
> 查询条件里能删，作者 7 查一次就够了。原列表里要留着，否则第三篇笔记就丢了。

## 一、三篇笔记，为什么只查两位作者？

```mermaid
flowchart TD
    A["List · 7、9、7"]
    B["Set · 7、9"]
    C["Map<br/>7 → 小林<br/>9 → 阿禾"]
    D["小林、阿禾、小林"]
    A -->|提取 ID 并去重| B
    B -->|批量查昵称| C
    A -->|保留原顺序| D
    C -->|按 ID 填回| D
```

`List` 保留顺序和重复项，`Set` 去重，`Queue` 决定下一项取谁。它们都属于 `Collection`，每次遍历拿到一个元素。

### 为什么 Map 单独分一类？

往 `Set` 里加一个 ID，写 `add(7L)` 就够了。给作者起昵称，还得说明 **7 对应谁**，所以用 `put(7L, "小林")`。

如果 `Map` 也继承 `Collection`，遍历时该返回 ID、昵称，还是一整对？Java 把这三种选择分别交给了三个方法。

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 374 222" style="max-width:510px" role="img" aria-label="同一个 Map 的三种视图。keySet 取键 7 和 9，values 取值小林和阿禾，entrySet 取两对 ID 和昵称。">
  <g font-family="system-ui, sans-serif" font-size="17" fill="var(--foreground)">
    <g fill="var(--card)" stroke="var(--border)">
      <rect x="1" y="1" width="372" height="220" rx="12"/>
      <path d="M14 74H360 M14 144H360" />
    </g>
    <g font-family="var(--mono)" font-size="16" font-weight="600">
      <text x="16" y="32">keySet()</text>
      <text x="16" y="102">values()</text>
      <text x="16" y="172">entrySet()</text>
    </g>
    <text x="16" y="56">只看 ID</text>
    <text x="16" y="126">只看昵称</text>
    <text x="16" y="196">看对应关系</text>
    <g fill="var(--accent)" stroke="var(--primary)">
      <rect x="134" y="22" width="44" height="32" rx="6"/>
      <rect x="246" y="22" width="44" height="32" rx="6"/>
      <rect x="180" y="92" width="56" height="32" rx="6"/>
      <rect x="292" y="92" width="56" height="32" rx="6"/>
      <rect x="134" y="162" width="102" height="32" rx="6"/>
      <rect x="246" y="162" width="102" height="32" rx="6"/>
    </g>
    <g text-anchor="middle">
      <g fill="var(--muted-foreground)" opacity=".55">
        <text x="208" y="44">小林</text><text x="320" y="44">阿禾</text>
        <text x="156" y="114">7</text><text x="268" y="114">9</text>
      </g>
      <g font-weight="600">
        <text x="156" y="44">7</text><text x="268" y="44">9</text>
        <text x="208" y="114">小林</text><text x="320" y="114">阿禾</text>
        <text x="185" y="184">7 → 小林</text><text x="297" y="184">9 → 阿禾</text>
      </g>
    </g>
  </g>
</svg>
```

它们都是原表的**视图**。先拿到昵称，再改原表，之前的视图也能看到新名字。

```java
Map<Long, String> names = new HashMap<>();
names.put(7L, "小林");
names.put(9L, "阿禾");
Collection<String> nicknames = names.values();

names.put(7L, "林林");  // 同一个键，替换旧值
names.size();          // 2
nicknames.contains("林林"); // true
```

### 同一个 ArrayList，为什么有两种速度？

在 `[7, 9, 7]` 里，`get(1)` 直接取第 2 格。`contains(9L)` 先比 7，再比 9。如果找的是 8，就得比完全部 3 个。

元素个数 `n` 增到 3 万，取第 2 格依旧能直接定位，找一个不存在的 ID 要比 3 万次。**时间复杂度看的是某个操作的工作量怎样随 `n` 增长。**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 318" style="max-width:520px" role="img" aria-label="按操作看时间复杂度。数组按下标取是常数时间，哈希按键查平均是常数时间，红黑树查找是对数时间，数组按值找最坏是线性时间。">
  <g font-family="system-ui, sans-serif" fill="var(--foreground)" font-size="16">
    <g fill="var(--card)" stroke="var(--border)">
      <rect x="1" y="1" width="388" height="98" rx="10"/>
      <rect x="1" y="110" width="388" height="98" rx="10"/>
      <rect x="1" y="219" width="388" height="98" rx="10"/>
    </g>
    <g fill="var(--accent)">
      <rect x="10" y="10" width="98" height="80" rx="7"/>
      <rect x="10" y="119" width="98" height="80" rx="7"/>
      <rect x="10" y="228" width="98" height="80" rx="7"/>
    </g>
    <g text-anchor="middle" font-weight="600">
      <g font-family="var(--mono)" font-size="18" fill="var(--primary)">
        <text x="59" y="44">O(1)</text>
        <text x="59" y="153">O(log n)</text>
        <text x="59" y="262">O(n)</text>
      </g>
      <text x="59" y="70">直接定位</text>
      <text x="59" y="179">逐层查找</text>
      <text x="59" y="288">逐个检查</text>
    </g>
    <g font-family="var(--mono)" font-size="16" font-weight="600">
      <text x="124" y="29">ArrayList.get(i)</text>
      <text x="124" y="138">TreeMap.get(key)</text>
      <text x="124" y="247">ArrayList.contains(x)</text>
    </g>
    <text x="124" y="55">由下标算出数组位置</text>
    <text x="124" y="81">元素翻倍，步骤不变</text>
    <text x="124" y="164">红黑树每层排除一侧</text>
    <text x="124" y="190">树高随 log n 增长</text>
    <text x="124" y="273">从第一个元素开始比</text>
    <text x="124" y="299">找不到时，要比完 n 个</text>
  </g>
</svg>
```

`HashMap` 用键算出存放的位置（桶），再在桶里核对键。分布均匀时，按 ID 查昵称平均是 `O(1)`。反过来用 `containsValue("小林")` 找昵称，可能要扫完整张表，因为昵称没参与分桶。

## 二、方法参数写哪个接口？

```mermaid
---
config:
  flowchart:
    padding: 6
    rankSpacing: 18
    nodeSpacing: 18
---
flowchart LR
    A([参数]) -->|按下标取| B([List])
    A -->|要求无重复| C([Set])
    A -->|只遍历或计数| D([Collection])
```

```java
static int count(Collection<Long> ids) {
    return ids.size();
}
```

传 `List` 得到 3，传去重后的 `Set` 得到 2。两者都实现了 `Collection`，所以同一个方法都能接收。

> [!question]- 在 count 里写 `ids.get(1)`，能编译吗？
>
> 不能。调用方可能传入没有下标的 `Set`。要取第 2 项，参数写 `List<Long> ids`，并先确认至少有两项。

### 左边写 List，右边为什么还要写 ArrayList？

```java
List<Long> ids = new ArrayList<>();
```

**编译时看左边**，`List` 声明了 `get(i)`，所以允许调用。**运行时看实际对象**，同一句 `get(2)` 可以有两种走法，这就是多态。

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 378 236" style="max-width:510px" role="img" aria-label="用 get(2) 取第三个元素。ArrayList 用下标直接定位。LinkedList 从较近的一端出发，本例从头沿链接走两步。">
  <g font-family="system-ui, sans-serif" font-size="16" fill="var(--foreground)">
    <rect x="1" y="1" width="376" height="234" rx="12" fill="var(--card)" stroke="var(--border)"/>
    <g font-family="var(--mono)" font-weight="600">
      <text x="17" y="28">ArrayList</text>
      <text x="17" y="146">LinkedList</text>
    </g>
    <g text-anchor="end">
      <text x="361" y="28">由下标算位置</text>
      <text x="361" y="146">从较近的一端开始走</text>
    </g>
    <g stroke="var(--border)" fill="var(--secondary)">
      <rect x="19" y="66" width="340" height="37" rx="6"/>
      <path d="M87 66v37 M291 66v37 M14 118h350"/>
      <rect x="18" y="184" width="42" height="36" rx="7"/>
      <rect x="93" y="184" width="42" height="36" rx="7"/>
      <rect x="243" y="184" width="42" height="36" rx="7"/>
      <rect x="318" y="184" width="42" height="36" rx="7"/>
    </g>
    <g fill="var(--accent)" stroke="var(--primary)" stroke-width="1.5">
      <rect x="155" y="66" width="68" height="37" rx="4"/>
      <rect x="168" y="184" width="42" height="36" rx="7"/>
    </g>
    <g fill="none" stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M189 39v21m-5-5 5 5 5-5 M64 202h24l-5-5m5 5-5 5 M139 202h24l-5-5m5 5-5 5"/>
      <path stroke="var(--muted-foreground)" d="M214 202h24l-5-5m5 5-5 5 M289 202h24l-5-5m5 5-5 5"/>
    </g>
    <g text-anchor="middle" font-family="var(--mono)" font-size="17">
      <text x="53" y="91">7</text><text x="121" y="91">9</text><text x="189" y="91" font-weight="700">7</text><text x="257" y="91">4</text><text x="325" y="91">6</text>
      <text x="39" y="208">7</text><text x="114" y="208">9</text><text x="189" y="208" font-weight="700">7</text><text x="264" y="208">4</text><text x="339" y="208">6</text>
    </g>
    <g fill="var(--primary)" font-weight="600">
      <text x="118" y="55">下标 2</text>
      <text x="23" y="175">起点</text><text x="88" y="175">第 1 步</text><text x="163" y="175">第 2 步</text>
    </g>
  </g>
</svg>
```

**MyBatis-Plus 的 `selectList` 返回 `List`，不能直接赋给 `Set`。** 要统计作者人数，得把每篇笔记的作者 ID 加进集合。

```java
List<Note> notes = mapper.selectList(wrapper);
Set<Long> authorIds = new HashSet<>();
for (Note note : notes) {
    authorIds.add(note.getAuthorId());
}
```

`HashSet` 把 ID 存在内部 `HashMap` 的键里。第二次加 7，键已存在，`add` 返回 `false`。

## 三、按操作查时间复杂度

### 1. List 保存顺序和重复项

| 实现类 | 常用操作与代价 |
| :--- | :--- |
| `ArrayList` | 动态数组。按下标取 `O(1)`，尾部追加均摊 `O(1)`。在开头插入要把后面的元素往后挪，`O(n)`。 |
| `LinkedList` | 双向链表。两端增删 `O(1)`。按下标找中间节点要一步步走，`O(n)`。 |

**均摊**指把偶尔扩容的成本分到多次追加上。数组满时要复制 `n` 个元素，那一次仍要 `O(n)`。

### 2. Set 保证元素不重复

| 实现类 | 查一个 ID 用 `contains` |
| :--- | :--- |
| `HashSet` | 哈希表，平均 `O(1)`。不保证遍历顺序。 |
| `LinkedHashSet` | 平均 `O(1)`。额外用链表记住首次插入顺序。 |
| `TreeSet` | 红黑树，`O(log n)`。遍历时按大小或指定规则排序。 |

### 3. Queue 决定下一项取谁

| 实现类 | 查看与取出 |
| :--- | :--- |
| `ArrayDeque` | 双端队列 `Deque` 的一种实现。用循环数组，两端进出均摊 `O(1)`。一头进、另一头出就是队列，同一头进出就是栈。 |
| `PriorityQueue` | 默认最小值在堆顶。`peek()` 只看一眼，`O(1)`。`poll()` 拿走后还要调整堆，`O(log n)`。 |

### 4. Map 按键找值

| 实现类 | 按键查一次用 `get` |
| :--- | :--- |
| `HashMap` | 哈希表，平均 `O(1)`。适合按作者 ID 查昵称。 |
| `LinkedHashMap` | 平均 `O(1)`。额外用链表记顺序，默认按插入顺序遍历。 |
| `TreeMap` | 红黑树，`O(log n)`。按键排序，方便找某个范围内的键。 |
| `ConcurrentHashMap` | 哈希分布均匀时平均 `O(1)`。支持多线程并发读写，键和值都不能为 `null`。 |

## 四、常用 API 和易错写法

| 要做什么 | Java 写法 |
| :--- | :--- |
| 追加、取最后一项 | `list.add(x)`、`list.get(list.size() - 1)`，JDK 21 起可用 `list.getLast()` |
| 取前 10 项 | `list.subList(0, 10)` 要求至少 10 项。需要独立副本时再包一层 `new ArrayList<>(...)` |
| 判断首次加入 | `set.add(id)` 首次返回 `true`，重复返回 `false` |
| 判断是否存在 | `set.contains(id)`，`HashSet` 平均 `O(1)`，`TreeSet` 为 `O(log n)` |
| 双端队列 | `Deque` 用 `offerLast` 入队、`pollFirst` 出队。作栈时用 `push` 和 `pop` |
| 按键计数 | `map.put(k, map.getOrDefault(k, 0) + 1)` |
| 按键分组 | `map.computeIfAbsent(k, x -> new ArrayList<>()).add(v)` |
| 遍历键值对 | `for (var e : map.entrySet())`，用 `e.getKey()` 和 `e.getValue()` 取值 |

**四个容易写错的地方**

1. `HashSet<Long>` 里有 `101L`，用 `contains(101)` 却找不到。`101` 装箱成 `Integer`，和 `Long` 不相等。
2. `List<Integer>` 的 `remove(1)` 删除第 2 项。要删除数值 1，用 `remove(Integer.valueOf(1))`。
3. `List.of()`、`Set.of()`、`Map.of()` 和 `stream().toList()` 返回的集合不能增删。`subList` 是视图，修改会影响原列表。
4. 增强 `for` 里直接删除列表元素可能触发 `ConcurrentModificationException`。按条件删除可用 `notes.removeIf(n -> n.getDeleted() == 1)`。

## 五、Stream 什么时候开始计算？

```mermaid
flowchart TD
    A["notes.stream()"]
    B["map · 取作者 ID"]
    C["distinct · 去重"]
    D["toList · 7、9"]
    A -->|记录规则| B
    B --> C
    C -->|终止操作触发计算| D
```

```java
var ids = notes.stream()
    .map(Note::getAuthorId)
    .distinct()
    .toList();
```

这段代码保留原列表。同一个流只能消费一次，再处理要重新调用 `notes.stream()`。

### 常用写法

| 用途 | 写法与边界 |
| :--- | :--- |
| 过滤空值 | `list.stream().filter(Objects::nonNull).toList()` |
| 收集成可修改列表 | `stream.collect(Collectors.toCollection(ArrayList::new))`。JDK 16 起的 `toList()` 返回不可修改列表 |
| 去重并保留插入顺序 | `stream.collect(Collectors.toCollection(LinkedHashSet::new))` |
| 按 ID 建表 | `users.stream().collect(Collectors.toMap(User::getId, Function.identity(), (a, b) -> a))`。第三个参数表示重复时保留第一项，省略它则遇到重复键会抛异常 |
| 按父评论分组 | `replies.stream().collect(Collectors.groupingBy(Comment::getParentId))`。分组键不能为 `null` |
| 至少一个、全部满足 | `stream.anyMatch(x -> x > 10)` 或 `stream.allMatch(x -> x > 10)`，一旦能确定结果就停止 |

## 六、后端实战

### 1. 给一页笔记补上作者和点赞状态

先批量查，再用 `for` 组装。即使一页有 20 篇笔记，循环里也不用查数据库。

```java
public List<NoteVO> listNotes(Long currentUserId) {

    // ① 按分页顺序查笔记
    List<Note> notes = noteMapper.selectPageList();
    if (notes.isEmpty()) {
        return List.of();
    }

    // ② 保留笔记 ID，去重作者 ID
    List<Long> noteIds = notes.stream()
            .map(Note::getId)
            .toList();
    Set<Long> authorIds = notes.stream()
            .map(Note::getAuthorId)
            .collect(Collectors.toSet());

    // ③ 一次查出作者，按 ID 建表
    List<User> authors = userMapper.selectBatchIds(authorIds);
    Map<Long, User> userMap = authors.stream()
            .collect(Collectors.toMap(User::getId, Function.identity(), (a, b) -> a));

    // ④ 游客跳过点赞查询
    Set<Long> likedIds = currentUserId == null
            ? Set.of()
            : likeMapper.selectLikedNoteIds(currentUserId, noteIds);

    // ⑤ 按原顺序组装结果
    List<NoteVO> result = new ArrayList<>();
    for (Note note : notes) {
        User author = userMap.get(note.getAuthorId());
        boolean liked = likedIds.contains(note.getId());
        result.add(toVO(note, author, liked));
    }

    return result;
}
```

### 2. 按搜索结果的顺序返回笔记

搜索结果是 `[9, 3, 7]`。MySQL 的 `IN` 不保证这个顺序。沿原 ID 列表取值，如果 3 已删除，就返回 `[9, 7]`。

```java
// 按 ID 建表
List<Note> dbNotes = noteMapper.selectBatchIds(noteIds);
Map<Long, Note> noteMap = dbNotes.stream()
        .collect(Collectors.toMap(Note::getId, Function.identity(), (a, b) -> a));

// 跳过已删除的笔记
List<Note> orderedNotes = new ArrayList<>();
for (Long noteId : noteIds) {
    Note note = noteMap.get(noteId);
    if (note != null) {
        orderedNotes.add(note);
    }
}
```
