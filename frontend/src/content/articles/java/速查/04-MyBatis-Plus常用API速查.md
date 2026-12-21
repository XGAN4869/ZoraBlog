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

## BaseMapper 高频方法速查

| 方法 | 返回值 | 适用场景与注意 |
| :--- | :--- | :--- |
| `selectById(id)` | `T` | 按主键点查，无结果返回 `null` |
| `selectBatchIds(ids)` | `List<T>` | 按主键批量回表（如补作者），**入参空集合前先判空** |
| `selectList(wrapper)` | `List<T>` | 条件查列表，无结果返回空 `List` |
| `selectOne(wrapper)` | `T` | 查唯一一条，无结果返回 `null`，**命中多行默认抛异常** |
| `selectCount(wrapper)` | `Long` | 查总数 / 判重，无记录返回 `0L` |
| `exists(wrapper)` | `boolean` | 仅判断是否存在，比 `selectCount > 0` 更直白 |
| `insert(entity)` | `int` | 插入单条并返回影响行数，自增主键自动回填 |
| `updateById(entity)` | `int` | 按主键更新实体中的**非 `null` 字段**（无法把字段改回 `NULL`） |
| `update(entity, wrapper)` | `int` | 按条件更新，见下方 `LambdaUpdateWrapper` 与 `null` 首参对照 |
| `delete(wrapper)` | `int` | 按条件删除，返回实际删除行数（用 `deleted > 0` 防重复扣计数） |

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

| 链式入口 | 常用终结方法 | 等价于 |
| :--- | :--- | :--- |
| `lambdaQuery()` | `.list()` / `.one()` / `.count()` / `.exists()` | `mapper.selectList/One/Count/exists(new LambdaQueryWrapper<>())` |
| `lambdaUpdate()` | `.set(...).update()` / `.setSql(...).update(new User())` | `mapper.update(entityOrNull, new LambdaUpdateWrapper<>()) > 0` |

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
