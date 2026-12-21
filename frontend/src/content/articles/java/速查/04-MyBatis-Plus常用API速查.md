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

| 分类 | 方法 | 返回值 | 适用场景 / 空值与坑点 |
| :--- | :--- | :--- | :--- |
| 查单条 | `selectById(id)` | `T` | 按主键点查，无结果返回 `null` |
| 查单条 | `selectOne(wrapper)` | `T` | 条件查唯一一条，无结果返回 `null`，**命中多行默认抛异常**（`selectOne(w, false)` 遇多行取首条） |
| 查列表 | `selectBatchIds(ids)` | `List<T>` | 按主键批量回表，无结果返回空 `List`；**空集合入参前先判空** |
| 查列表 | `selectList(wrapper)` | `List<T>` | 条件查列表，无结果返回空 `List`（不为 `null`） |
| 查分页 | `selectPage(page, wrapper)` | `IPage<T>` | 分页查（含 `getRecords()` / `getTotal()`），需配置分页拦截器 |
| 查统计 | `selectCount(wrapper)` | `Long` | 查总数 / 判重，无记录返回 `0L` |
| 判存在 | `exists(wrapper)` | `boolean` | 仅判断是否存在，存在 `true` / 不存在 `false` |
| 查投影 | `selectMaps(wrapper)` | `List<Map<String, Object>>` | 返回「列名 → 值」的列表（**不是按 ID 索引的 Map**） |
| 查单列 | `selectObjs(wrapper)` | `List<Object>` | 只取每行第 1 列的值（配合 `.select(User::getId)` 取 ID 列表） |
| 新增 | `insert(entity)` | `int` | 返回影响行数（通常 `1`），自增主键自动回填 `entity.getId()` |
| 更新 | `updateById(entity)` | `int` | 返回影响行数；按主键更新实体中的**非 `null` 字段**（无法置空） |
| 更新 | `update(entity, wrapper)` | `int` | 返回影响行数；按条件更新，见下方 `null` 首参对照 |
| 更新 | `update(wrapper)` | `int` | 返回影响行数；等价 `update(null, wrapper)`，不触发自动填充 |
| 删除 | `deleteById(id)` / `deleteById(entity)` | `int` | 返回影响行数；配 `@TableLogic` 转逻辑删除，需自动填充 `updateTime` 时传 `entity` |
| 删除 | `deleteBatchIds(ids)` | `int` | 返回实际删除行数；空集合入参前先判空 |
| 删除 | `delete(wrapper)` | `int` | 返回实际删除行数；业务用 `deleted > 0` 防重复扣计数 |

## LambdaQueryWrapper 常用条件速查

适用场景：**单表查询（`selectList`/`selectOne`/`selectCount`）和条件删除（`delete`）**。

| 分类 | 方法 | 生成 SQL | 必看坑点 |
| :--- | :--- | :--- | :--- |
| 比较 | `.eq` / `.ne` / `.gt` / `.ge` / `.lt` / `.le` | `=` / `!=` / `>` / `>=` / `<` / `<=` | 左侧写 `Entity::getXxx` 反推列名，右侧预编译防注入 |
| 集合范围 | `.in` / `.notIn` / `.between` | `IN (...)` / `NOT IN (...)` / `BETWEEN` | 集合可能为空时务必加首参布尔开关 |
| 模糊空值 | `.like` / `.likeLeft` / `.likeRight` / `.isNull` / `.isNotNull` | `%v%` / `%v` / `v%` / `IS NULL` | 前导 `%` 不走 B+ 树索引 |
| 动态开关 | `.eq(cond, Col, val)` / `.notIn(!ids.isEmpty(), Col, ids)` | `cond == false` 时跳过 | 防止拼出非法 SQL `NOT IN ()` |
| 括号分组 | `.and(w -> w.xxx().or().yyy())` | `AND ( ... OR ... )` | `OR` 必须套 `.and(w -> ...)` 防优先级越界 |
| 列与排序 | `.select(Col...)` / `.orderByDesc(Col...)` / `.last("LIMIT 20")` | 指定列 / `ORDER BY` / 截断 | 少查大字段避免 `SELECT *` |

## LambdaUpdateWrapper 常用方法速查

适用场景：**按条件只改少数几个字段、需要把某列显式改回 `NULL`、或者并发安全地做原子 `+1 / -1`（如扣库存、改粉丝数、条件限流修改）**。

| 方法 | 作用 | 示例 |
| :--- | :--- | :--- |
| `.set(Col, val)` | 显式设置字段值（**支持传 `null` 置空**） | `.set(User::getOpenid, null)` |
| `.set(cond, Col, val)` | 条件为 `true` 时才更新该列 | `.set(bio != null, User::getBio, bio)` |
| `.setSql("sql片段")` | 直接拼 `SET` 原子表达式（防并发先查再改丢失更新） | `.setSql("fans_count = fans_count - 1")` |
| `.setIncrBy(Col, num)` / `.setDecrBy(Col, num)` | MP 3.5+ 原子自增 / 自减语法糖（等价 `.setSql`） | `.setDecrBy(User::getFansCount, 1)` |
| 搭配 `WHERE` 条件 | 继承所有 `.eq` / `.gt` / `.and` 等筛选方法 | `.eq(User::getId, id).gt(User::getFansCount, 0)` |

**关键坑：`update(entity, wrapper)` vs `update(null, wrapper)`**：

| 写法 | 触发 `@TableField(fill)` 自动填充 | 显式置 `NULL` | 支持 `.setSql` 原子加减 |
| :--- | :--- | :--- | :--- |
| `update(entity, wrapper)` | ✅ 触发 | ❌ 忽略 `entity` 中的 `null` | ❌ 仅靠实体不支持 |
| `update(null, wrapper)` | ❌ **不触发**（需把 `null` 换 `new User()` 或手动 `.set(updateTime)`） | ✅ 支持 | ✅ 支持 |

## IService 链式快捷写法速查

适用场景：**Service 实现类继承了 `ServiceImpl<Mapper, Entity>`，想省略 `new Wrapper` 和 `mapper.xxx(...)`**。

| 链式写法 | 返回值 | 说明 |
| :--- | :--- | :--- |
| `lambdaQuery().eq(...).list()` | `List<T>` | 条件查列表，无结果返回空 `List` |
| `lambdaQuery().eq(...).one()` / `.oneOpt()` | `T` / `Optional<T>` | 查单条，无结果返回 `null` / `Optional.empty()` |
| `lambdaQuery().eq(...).count()` | `Long` | 查总数，无记录返回 `0L` |
| `lambdaQuery().eq(...).exists()` | `boolean` | 判断记录是否存在 |
| `lambdaQuery().eq(...).page(page)` | `IPage<T>` | 分页查询 |
| `lambdaUpdate().eq(...).set(...).update()` | `boolean` | 影响行数 `> 0` 返回 `true`；需自动填充传 `.update(new User())` |
| `lambdaUpdate().eq(...).remove()` | `boolean` | 条件删除，影响行数 `> 0` 返回 `true` |

## 常用代码模板

```java
// 1. LambdaQueryWrapper：单表条件查询 + 动态开关 + 游标括号 + 指定列
List<User> users = userMapper.selectList(new LambdaQueryWrapper<User>()
        .select(User::getId, User::getNickname, User::getFansCount)
        .eq(User::getStatus, 1)
        .notIn(!blockedIds.isEmpty(), User::getId, blockedIds)
        .and(cursorTime != null, w -> w.lt(User::getCreateTime, cursorTime)
                .or(o -> o.eq(User::getCreateTime, cursorTime)
                          .lt(User::getId, cursorId)))
        .orderByDesc(User::getCreateTime, User::getId)
        .last("LIMIT " + (size + 1)));

// 2. LambdaUpdateWrapper：原子扣减计数（首参传 new User() 保证触发 updateTime 自动填充）
int updated = userMapper.update(new User(), new LambdaUpdateWrapper<User>()
        .eq(User::getId, userId)
        .gt(User::getFansCount, 0)
        .setSql("fans_count = fans_count - 1"));

// 3. LambdaUpdateWrapper：显式把字段置为 NULL（如解绑微信 openid）
userMapper.update(new User(), new LambdaUpdateWrapper<User>()
        .eq(User::getId, userId)
        .set(User::getOpenid, null));

// 4. IService 链式写法（更简洁，适合 ServiceImpl 内直接用）
boolean ok = this.lambdaUpdate()
        .eq(User::getId, userId)
        .gt(User::getFansCount, 0)
        .setSql("fans_count = fans_count - 1")
        .update(new User());
```
