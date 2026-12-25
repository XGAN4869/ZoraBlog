# MyBatis-Plus 常用 API 速查

## Wrapper 全家桶：什么场景用哪个

```mermaid
flowchart LR
    OP{"单表操作类型"}
    OP -->|"条件查 / 计数 / 删除"| LQW["LambdaQueryWrapper (selectList / selectOne / delete)"]
    OP -->|"条件更新 / 置 NULL / 原子加减"| LUW["LambdaUpdateWrapper (.set / .setSql)"]
    OP -->|"Service 层想少写样板代码"| CHAIN["IService 链式: lambdaQuery() / lambdaUpdate()"]
    OP -->|"只按主键改几个非空字段"| BYID["mapper.updateById(entity)"]
```

| 类 / 写法 | 一句话适用场景 | 推荐度 |
| :--- | :--- | :--- |
| `LambdaQueryWrapper<T>` | 单表条件查询、计数、删除（`Entity::getXxx` 编译期防列名拼错） | ⭐⭐⭐⭐⭐ 主力 |
| `LambdaUpdateWrapper<T>` | 单表按条件改部分字段、**把字段置为 `NULL`**、**`.setSql` 原子加减** | ⭐⭐⭐⭐⭐ 主力 |
| `IService` 链式 `lambdaQuery()` / `lambdaUpdate()` | Service 继承 `ServiceImpl` 时省掉 `new Wrapper` 与传参给 `mapper`，一行链到底 | ⭐⭐⭐⭐ 极简推荐 |
| `Wrappers.lambdaQuery()` / `Wrappers.lambdaUpdate()` | 静态工厂简写，少写一遍泛型 `<User>` | ⭐⭐⭐⭐ 简写 |
| `QueryWrapper` / `UpdateWrapper` | 字符串列名版（如 `"fans_count"`），易拼错且不支持重构，仅动态列名兜底 | ⭐ 尽量不用 |

## Entity 常用注解速查

| 注解 | 作用 | 常用参数 / 坑点 |
| :--- | :--- | :--- |
| `@TableName("tb_note")` | 绑定实体与数据库表名 | 仅 MP 生成 SQL 时生效，手写 XML 无效 |
| `@TableId(type = IdType.AUTO)` | 主键策略 + **插入后回填 ID 到实体** | 漏写默认 `NONE`，`getId()` 可能为 `null`；分布式用 `ASSIGN_ID` |
| `@TableLogic` | 逻辑删除标记 | MP 自动追加 `AND deleted = 0`，**手写 XML 必须自己写** |
| `@TableField(fill = ...)` | 自动填充时间 | `FieldFill.INSERT` / `FieldFill.INSERT_UPDATE`，配 `MetaObjectHandler` |
| `@TableField("col_name")` | 显式指定列名 | 如 Java `deleted` 映射表列 `is_deleted` |

## BaseMapper 常用方法与返回值速查

| 分类 | 方法 | 返回值（有结果 / 无结果） | 适用场景与坑点 |
| :--- | :--- | :--- | :--- |
| 查单条 | `selectById(id)` | `T / null` | 按主键点查 |
| 查单条 | `selectOne(wrapper)` | `T / null` | 条件查唯一一条，**命中多行默认抛异常**（`selectOne(w, false)` 遇多行取首条） |
| 查列表 | `selectBatchIds(ids)` | `List<T> / []` | 按主键批量回表，**空集合入参前先判空** |
| 查列表 | `selectList(wrapper)` | `List<T> / []` | 条件查列表，不会返回 `null` |
| 查分页 | [`selectPage(page, wrapper)`](../设计模式/创建型/常用创建技巧/静态工厂方法/01-OrderItem.md) | `IPage<T>`（空页 `records=[]`） | 含 `getRecords()` / `getTotal()`，需配置分页拦截器；分页排序见 [`OrderItem` 链路](../设计模式/创建型/常用创建技巧/静态工厂方法/01-OrderItem.md) |
| 查统计 | `selectCount(wrapper)` | `Long / 0L` | 查总数 / 判重 |
| 判存在 | `exists(wrapper)` | `boolean`（`true / false`） | 仅判断记录是否存在 |
| 查投影 | `selectMaps(wrapper)` | `List<Map<String, Object>> / []` | 返回「列名 → 值」的列表（**不是按 ID 索引的 Map**） |
| 查单列 | `selectObjs(wrapper)` | `List<Object> / []` | 只取每行第 1 列（配合 `.select(User::getId)` 取 ID 列表） |
| 新增 | `insert(entity)` | `int`（影响行数，常为 `1`） | **无 `Wrapper`**（新建行无 `WHERE`），只收单个 `Entity` 非空字段；自增主键自动回填 `entity.getId()` |
| 更新 | `updateById(entity)` | `int`（`0` 表示未命中） | 按主键更新实体**非 `null` 字段**（无法置空） |
| 更新 | `update(entity, wrapper)` | `int`（`0` 表示未命中） | 按条件更新，见下方两槽位对照 |
| 更新 | `update(wrapper)` | `int`（`0` 表示未命中） | 等价 `update(null, wrapper)`，不触发实体自动填充 |
| 删除 | `deleteById(id)` / `deleteById(entity)` | `int`（`0` 表示未命中） | 配 `@TableLogic` 转逻辑删除；需自动填充 `updateTime` 时传 `entity` |
| 删除 | `deleteBatchIds(ids)` | `int`（实际删除行数） | 空集合入参前先判空 |
| 删除 | `delete(wrapper)` | `int`（实际删除行数） | 业务用 `deleted > 0` 防重复扣计数 |

### 返回值接收与拆壳：`T` vs `List<T>`

> 即使 `.select()` 只查 1 列，`selectOne` / `selectList` **仍返回实体外壳**（未查列全为 `null`），不会直接返回 `Long` 或 `List<Long>`。

| 方法 | 接收类型 | 取出单字段写法 | 必看细节 |
| :--- | :--- | :--- | :--- |
| `selectOne(w)` | 实体 `Topic`（无结果为 `null`） | 判空后直接 `topic.getId()` | 查询列无唯一索引时补 `.last("LIMIT 1")` 或 `selectOne(w, false)` 防多行报错 |
| `selectList(w)` | `List<NoteTopic>`（无结果为 `[]`） | 直接链 `.stream().map(NoteTopic::getTopicId).toList()` 拆壳成 `List<Long>` | 绝不返回 `null`，可直接接 `.stream()` |

### 为什么 `INSERT` 没有 `Wrapper`？以及 `insert` vs `insertIgnore`

> `Wrapper` 本质是拼 **`WHERE` 条件**（查哪行 `selectList` / 改哪行 `update` / 删哪行 `delete`）；`INSERT` 是凭空新建一行，根本没有 `WHERE`，所以**没有 `Wrapper`**。

| 方法 | 来源 | 入参规定 | 常见写法 |
| :--- | :--- | :--- | :--- |
| `insert(Entity entity)` | **MP 自带** | **固定只收 `BaseMapper<T>` 绑定的实体类 `T`**（如 `NoteLike`） | `NoteLike like = new NoteLike(); ...; mapper.insert(like);` |
| `insertIgnore(...)` | **手写 SQL**（MP 没有） | **参数完全自定义**（可直传多个 `@Param` 基本参数，也可传 `Entity`） | `mapper.insertIgnore(10L, 99L)` 对应 XML `INSERT IGNORE INTO ... VALUES (#{noteId}, #{userId})` |

- **`entity` 是什么格式？** 严格对应 `BaseMapper<T>` 绑定的**这张表的实体类**（带 `@TableName("表名")`，Java 驼峰属性默认映射表下划线列），传别的类编译直接报错。
- **哪些字段必须 `set`？** 不是随便选两个——MP 默认**只把非 `null` 字段拼进 `INSERT`**，其余留 `null` 交给数据库。所以：**表里 `NOT NULL` 且无默认值、非自增、无自动填充的列必须 `set`**（漏了 MySQL 报 `doesn't have a default value`）；自增 `id`、有 `DEFAULT` 的列（如 `create_time`/`status`）、配了 `FieldFill.INSERT` 的列、以及允许 `NULL` 的列都可以不 `set`。

## LambdaQueryWrapper 常用条件速查

适用场景：**单表查询（`selectList`/`selectOne`/`selectCount`）和条件删除（`delete`）**。

> **参数约定**：`col` = 列方法引用（`User::getId`）；`val` = 条件值；`cond` = `boolean` 开关（所有条件方法均支持放第 1 参，`false` 跳过）；`w` = 框架传入的**子 Wrapper**（`Consumer<LambdaQueryWrapper<T>>`，不是循环，只跑一次用来拼括号内的子条件）。
> **链式顺序自由**：`.select()` / `.eq()` / `.in()` / `.orderByDesc()` 调用先后不影响最终 SQL 组装；无 `DISTINCT` 时 `ORDER BY` 列也不必出现在 `.select()` 中。

| 分类 | 方法与参数 | 生成 SQL | 参数说明与坑点 |
| :--- | :--- | :--- | :--- |
| 比较 | `.eq(col, val)` / `.ne` / `.gt` / `.ge` / `.lt` / `.le` | `=` / `!=` / `>` / `>=` / `<` / `<=` | `col` 反推列名，`val` 预编译 `?` 防注入 |
| 集合 | `.in(col, Collection<?> vals)` / `.notIn(col, vals)` | `IN (...)` / `NOT IN (...)` | `vals` 传 `List`/`Set`；**`notIn` 判空用首参跳过，`in` 判空必须提前 `return []`**（见下） |
| 区间 | `.between(col, v1, v2)` / `.notBetween(col, v1, v2)` | `BETWEEN v1 AND v2` | 闭区间，包含边界 `v1` 和 `v2` |
| 模糊 | `.like(col, val)` / `.likeLeft(col, val)` / `.likeRight(col, val)` | `%v%` / `%v` / `v%` | `val` 只需传原词，框架自动补 `%`；前导 `%` 不走 B+ 树索引 |
| 空值 | `.isNull(col)` / `.isNotNull(col)` | `IS NULL` / `IS NOT NULL` | 只传列 `col`，不要写 `.eq(col, null)` |
| 动态开关 | `.eq(boolean cond, col, val)` / `.notIn(!ids.isEmpty(), col, ids)` | `cond == false` 时忽略 | 替代手写 `if (...) wrapper.eq(...)` |
| 括号分组 | `.and(w -> w.xxx().or().yyy())` / `.and(cond, w -> ...)` | `AND ( ... OR ... )` | `w` 是括号内的子 Wrapper；`OR` 必须套 `.and(w -> ...)` 防优先级越界 |
| 列与排序 | `.select(col1, col2...)` / `.orderByDesc(col...)` / `.last(String sql)` | 指定列 / `ORDER BY` / 末尾拼 SQL | 少查大字段避免 `SELECT *`；`.last("LIMIT 20")` 直接拼末尾注意防注入 |

### 空集合大坑：`in`（白名单）vs `notIn`（黑名单）

| 场景 | 集合为空 `[]` 时若跳过条件 | 正确写法 |
| :--- | :--- | :--- |
| `notIn`（黑名单过滤） | 无条件 → 查全表（没人被拉黑，✅ 语义正确） | `.notIn(!blockIds.isEmpty(), User::getId, blockIds)` |
| `in`（白名单查询） | 无条件 → **查出全表！**（本应返回空，❌ 经典大坑） | 提前短路：`if (ids == null \|\| ids.isEmpty()) return List.of();` |

> **一句话记住**：`notIn` 判空用 `cond` 跳过；`in` 判空必须**提前 `return` 空集合**（避免全表泄露，也省一次无效查库）。另外，多步抽 ID + `in` 只适合**小集合回表**（如单篇笔记的几个话题）；大基数跨表筛选排序分页（如热门话题下的笔记流）应改用手写 XML `JOIN` + `LIMIT`。

## LambdaUpdateWrapper 常用方法速查

适用场景：**按条件只改少数几个字段、需要把某列显式改回 `NULL`、或者并发安全地做原子 `+1 / -1`（如扣库存、改粉丝数、条件限流修改）**。

| 方法 | 作用 | 示例 |
| :--- | :--- | :--- |
| `.set(Col, val)` | 显式设置字段值（**支持传 `null` 置空**） | `.set(User::getOpenid, null)` |
| `.set(cond, Col, val)` | 条件为 `true` 时才更新该列 | `.set(bio != null, User::getBio, bio)` |
| `.setSql("sql片段")` | 直接拼 `SET` 原子表达式（防并发先查再改丢失更新） | `.setSql("fans_count = fans_count - 1")` |
| `.setIncrBy(Col, num)` / `.setDecrBy(Col, num)` | MP 3.5+ 原子自增 / 自减语法糖（等价 `.setSql`） | `.setDecrBy(User::getFansCount, 1)` |
| 搭配 `WHERE` 条件 | 继承所有 `.eq` / `.gt` / `.and` 等筛选方法 | `.eq(User::getId, id).gt(User::getFansCount, 0)` |

### `update(entity, wrapper)` 两槽位供料模型

```sql
UPDATE 表名
SET    [槽位1：改什么值]   -- 参数1 entity(仅非空字段) 或 参数2 wrapper(.set / .setSql)
WHERE  [槽位2：改哪几行]   -- 参数2 wrapper(条件)
```

哪个位置传 `null` = **「不用这个参数来供料」**：

| 写法 | `SET` 供料 | `WHERE` 供料 | 实体自动填充 | 实战含义 / 风险 |
| :--- | :--- | :--- | :--- | :--- |
| `update(null, wrapper)` | Wrapper（`.set` / `.setSql`） | Wrapper | ❌ 跳过 | **完全无害占位符**；最适合把列改 `NULL` 或只改 1~2 列防误改 |
| `update(entity, wrapper)` | Entity 非空字段（或 Wrapper） | Wrapper | ✅ 触发 | 避免 Entity 与 Wrapper 重复设同一列 |
| `update(entity, null)` | Entity 非空字段 | **无业务条件** | ✅ 触发 | ⚠️ **高危全表更新！** 即使 `setId(1L)` 或配了逻辑删除也会改全表未删行 |
| `update(null, null)` | 无 | 无 | ❌ | 无效 SQL / 报错，无业务价值 |
| `updateById(entity)` | Entity 非空字段 | 实体主键 `@TableId` | ✅ 触发 | 默认忽略 `null` 属性，**无法把字段改回 `NULL`** |

> **自动填充小坑**：`update(null, wrapper)` 没有实体载体，不会触发 `MetaObjectHandler`；需要填 `update_time` 时，要么把首参换成 `new Note()`，要么补一句 `.set(Note::getUpdateTime, LocalDateTime.now())`（若表列配了 MySQL `ON UPDATE CURRENT_TIMESTAMP`，其他列变动时 DB 层也会兜底刷新）。

## MyBatis-Plus 中的 `null` 速查

| 写法 | 所处位置 | 真实含义 | 对 SQL 的影响 |
| :--- | :--- | :--- | :--- |
| `update(null, wrapper)` | 第 1 参数 | 不传实体对象 | `SET` 由 Wrapper 提供，跳过实体自动填充 |
| `update(entity, null)` | 第 2 参数 | 不提供条件 | ⚠️ 无 `WHERE` 业务条件，可能全表更新 |
| `selectList(null)` | 查询参数 | 不加额外条件 | 查全部符合默认条件（如 `deleted = 0`）的记录 |
| `entity.setXxx(null)` | 实体属性 | 默认更新策略忽略 | `updateById` 不把该列放进 `SET`，原值保留 |
| `.set(User::getXxx, null)` | Wrapper `.set` | **主动清空列** | 生成 `SET xxx = NULL`（需表列允许 `NULL`） |
| `.isNull(User::getXxx)` | 查询条件 | 筛选空值行 | 生成 `WHERE xxx IS NULL`（**别写 `.eq(Col, null)`**） |
| `selectById()` 返回 `null` | 返回值 | 查无此记录 | `selectList` 无结果返回 `[]`，`selectCount` 返回 `0L` |
| `if (entity == null)` | Java 判断 | 引用为空 | 纯 Java 判空，与 SQL 无关 |

## IService 链式快捷写法速查

适用场景：**Service 实现类继承了 `ServiceImpl<Mapper, Entity>`，想省略 `new Wrapper` 和 `mapper.xxx(...)`**。

| 链式写法 | 返回值（有结果 / 无结果） | 说明 |
| :--- | :--- | :--- |
| `lambdaQuery().eq(...).list()` | `List<T> / []` | 条件查列表 |
| `lambdaQuery().eq(...).one()` | `T / null` | 查单条，命中多行默认抛异常 |
| `lambdaQuery().eq(...).oneOpt()` | `Optional<T> / Optional.empty()` | 查单条，方便链式判空 |
| `lambdaQuery().eq(...).count()` | `Long / 0L` | 查总数 |
| `lambdaQuery().eq(...).exists()` | `boolean`（`true / false`） | 判断记录是否存在 |
| `lambdaQuery().eq(...).page(page)` | `IPage<T>`（空页 `records=[]`） | 分页查询 |
| `lambdaUpdate().eq(...).set(...).update()` | `boolean`（`true / false`） | 影响行数 `> 0` 为 `true`；需自动填充传 `.update(new User())` |
| `lambdaUpdate().eq(...).remove()` | `boolean`（`true / false`） | 条件删除，影响行数 `> 0` 为 `true` |

## 常用代码模板

```java
// 1. 单表条件查询（指定列 + notIn 黑名单动态开关 + 游标括号）
List<User> users = userMapper.selectList(new LambdaQueryWrapper<User>()
        .select(User::getId, User::getNickname, User::getFansCount)
        .eq(User::getStatus, 1)
        .notIn(!blockedIds.isEmpty(), User::getId, blockedIds)
        .and(cursorTime != null, w -> w.lt(User::getCreateTime, cursorTime)
                .or(o -> o.eq(User::getCreateTime, cursorTime)
                          .lt(User::getId, cursorId)))
        .orderByDesc(User::getCreateTime, User::getId)
        .last("LIMIT " + (size + 1)));

// 2. 查字段为空用 isNull（不要写 .eq(Col, null)）
List<User> list = userMapper.selectList(new LambdaQueryWrapper<User>()
        .isNull(User::getCancelApplyTime));

// 3. 只查单字段 + Stream 抽取（.select 仍返回实体，接 map 才拿到字段集合）
// ① 只用 .select -> List<NoteTopic>（未查列均为 null）
List<NoteTopic> rows = noteTopicMapper.selectList(new LambdaQueryWrapper<NoteTopic>()
        .select(NoteTopic::getTopicId)
        .eq(NoteTopic::getNoteId, 101L));
// mock: [
//   { id: null, noteId: null, topicId: 3 },
//   { id: null, noteId: null, topicId: 5 },
//   { id: null, noteId: null, topicId: 8 }
// ]

// ② 再接 Stream.map -> List<Long>（需去重换 .collect(Collectors.toSet())）
List<Long> topicIds = rows.stream()
        .map(NoteTopic::getTopicId)
        .toList();
// mock: [3, 5, 8]

// 4. 白名单 in 小集合回表：必须先判空短路（❌ 绝不能写 .in(!topicIds.isEmpty(), ...)）
if (topicIds == null || topicIds.isEmpty()) {
    return List.of(); // 避免跳过条件查出全表，顺带省一次无效查库
}
List<Topic> topics = topicMapper.selectList(new LambdaQueryWrapper<Topic>()
        .select(Topic::getId, Topic::getName)
        .in(Topic::getId, topicIds));

// 5. LambdaUpdateWrapper：原子扣减计数（首参传 new User() 触发 updateTime 自动填充）
int updated = userMapper.update(new User(), new LambdaUpdateWrapper<User>()
        .eq(User::getId, userId)
        .gt(User::getFansCount, 0)
        .setSql("fans_count = fans_count - 1"));

// 6. 同一语句出现 3 个 null（首参不传实体 + .set 主动清空列，如撤销注销）
userMapper.update(null, new LambdaUpdateWrapper<User>()
        .eq(User::getId, me)
        .eq(User::getStatus, STATUS_CANCELLING)
        .set(User::getStatus, STATUS_NORMAL)
        .set(User::getCancelApplyTime, null)
        .set(User::getCancelEffectiveTime, null));

// 7. IService 链式写法（适合 ServiceImpl 内直接用）
boolean ok = this.lambdaUpdate()
        .eq(User::getId, userId)
        .gt(User::getFansCount, 0)
        .setSql("fans_count = fans_count - 1")
        .update(new User());
```
