# MyBatis-Plus 底层机制与 Null 语义必看

面试问 MyBatis-Plus 很少考背 API，常考几个一问就露馅的底层与线上边界：`null` 在不同位置为什么表现相反、自动填充为什么有时失效、方法引用 `::` 怎么反推列名、手写 XML 时注解为何失效、Mapper 怎么划分，以及空集合下 `in` / `notIn` 的语义反转。

## 1. 两槽位供料模型与 `null` 的 5 种语义

理解 `update(entity, wrapper)` 最直观的方式，是把它看成给一条 SQL 的**两个槽位供料**：
- **槽位 1（`SET` 改什么）**：参数 1 `entity` 只挑**非 `null` 字段**供料；参数 2 `wrapper` 也能通过 `.set()` / `.setSql()` 供料。
- **槽位 2（`WHERE` 改哪几行）**：只能由参数 2 `wrapper` 供料。
- **哪个位置传 `null`，就是“不用这个参数供料”**：
  - `update(null, wrapper)`：首参 `null` 是无害占位符，全交给 `wrapper`。实战经常**故意这么写**有两个核心原因：① **把字段改回数据库 `NULL`**（`entity.setXxx(null)` 默认会被 MP 忽略）；② **只改一两列，写啥改啥最干净，不怕误改实体上其他字段**。
  - `update(entity, null)`：不给 `WHERE` 供料 → 生成无业务条件的 `UPDATE`（配了逻辑删除也顶多是 `WHERE deleted = 0`），**哪怕设了 `entity.setId(1L)` 照样改全表**；按主键更新必须用 `updateById`。

把范围放大到整个后端，看到 `null` 只需按**位置**定性：

| 出现位置 | 含义 | 典型反例 / 踩坑 |
| :--- | :--- | :--- |
| **方法参数**（`update(null, w)` / `selectList(null)`） | 不用该参数供料（不传实体 / 不加额外条件） | `update(entity, null)` 不读 `entity.id`，会导致全表更新 |
| **Entity 属性**（`user.setXxx(null)`） | 默认策略（`FieldStrategy.NOT_NULL`）**忽略该字段** | `updateById` 传 `null` 保留旧值，除非改 `@TableField(updateStrategy = FieldStrategy.ALWAYS)` |
| **Wrapper `.set`**（`.set(User::getXxx, null)`） | 显式指令，生成 `SET xxx = NULL` | 数据库列为 `NOT NULL` 时写入 `NULL` 直接报错 |
| **查询条件**（`.isNull(User::getXxx)`） | 匹配数据库空值，生成 `IS NULL` | 不能写 `.eq(Col, null)`，SQL 中 `= NULL` 恒不为真 |
| **方法返回值** | 查无记录的空态约定 | `selectById`/`selectOne` 返回 `null`；`selectList` 返回 `[]`；`selectCount` 返回 `0L` |

## 2. 为什么 `update(null, wrapper)` 不触发自动填充，但 `update_time` 仍可能更新？

`MetaObjectHandler#updateFill(MetaObject)` 必须拿到一个**实体对象载体**才能反射写入 `updateTime`。当首参传 `null` 时没有实体载体，Java 层自动填充会直接跳过；但若数据库建表语句配了 `ON UPDATE CURRENT_TIMESTAMP`，MySQL 层会在其他列实际变化且 SQL 未显式覆盖时间时兜底更新。

```mermaid
flowchart TD
    CALL["mapper.update(entityOrNull, wrapper)"] --> Q{"首参 entity 是否为 null?"}
    Q -->|"传入实体 (entity / new User())"| FILL["Java 层 MetaObjectHandler 触发 -> 写入 entity.updateTime"]
    Q -->|"传入 null"| SKIP["跳过 Java 层实体自动填充"]
    FILL --> SQL["执行 UPDATE SQL"]
    SKIP --> SQL
    SQL --> DB{"表列有 ON UPDATE CURRENT_TIMESTAMP 且其他列有变化?"}
    DB -->|"是"| DBFILL["MySQL 自动刷新 update_time"]
    DB -->|"否 (如改值与原值相同或未配)"| NOFILL["update_time 保持不变"]
```

**面试结论**：两套机制独立运行——不能靠「首参传 `null` 碰巧有 MySQL 兜底」蒙混过关；如果业务依赖 `MetaObjectHandler`（如填充 `updateBy` 操作人或无 MySQL 自动时间触发器），要么首参传 `new User()`，要么在 Wrapper 里显式 `.set(User::getUpdateTime, LocalDateTime.now())`。

## 3. 方法引用 `::` 在 Stream vs LambdaWrapper 的本质差异

同样写 `User::getNickname`，底层做的完全不是一件事：
- **Stream 中**（`users.stream().map(User::getNickname)`）：**真正调用** getter 方法，取出内存里的字段值。
- **LambdaWrapper 中**（`.eq(User::getNickname, name)`）：**不执行** getter，而是通过 `SFunction`（继承 `Serializable`）拿到序列化 Lambda 元数据，解析出方法名 `getNickname` → 去掉 `get` 转下划线 → 反推数据库列名 `nickname`，从而在编译期防止列名拼错并支持 IDE 重构。

## 4. 为什么手写 XML 时 `@TableLogic` 等 MP 注解全部失效？

MyBatis-Plus 只是在 MyBatis 执行前增加了一层 **SQL 生成期增强**：
- `@TableName`、`@TableId`、`@TableField`、`@TableLogic` 只在 MP 解析实体 `TableInfo` 并自动拼装 `BaseMapper` SQL 时起作用。
- 手写 XML 跳过了 MP 的 SQL 拼装器，直接交给原生 MyBatis 执行，因此 `WHERE` 里必须显式手写 `AND deleted = 0`。
- **例外边界**：MP 的**执行期拦截器插件**（如分页插件、防全表更新与删除插件、乐观锁拦截器）挂在 MyBatis `Interceptor` 链上，对自定义 XML 同样生效。

## 5. 什么时候继承 `BaseMapper` / `IService`，多表 Mapper 怎么划分？

高频认知误区是「用了手写 XML 就不能继承 `BaseMapper`」。**真正的分界线只有一个：它有没有对应一张具体的数据库表（单表实体类）**。

- **单表 1 对 1 建基础 Mapper**：有 3 张表、3 个实体（`User`、`Follow`、`Block`），就建 3 个各自 `extends BaseMapper<对应实体>` 的 Mapper；涉及多表的业务 Service 不继承 `ServiceImpl`，而是通过 `@RequiredArgsConstructor` 同时注入多个 Mapper 组合编排。
- **继承 `BaseMapper` 与手写 XML 完全共存**：只要 Mapper 明确归属某张单表（如 `SearchHistoryMapper extends BaseMapper<SearchHistory>` 或 `NoteMapper`），就能同时享受 MP 单表 CRUD 和同名 XML 里的自定义复杂 SQL。
- **跨表 XML 的两种归属**：
  1. 以某张主表为主的联查（如查笔记顺带关联作者）→ 直接放主表 `NoteMapper` + `NoteMapper.xml`；
  2. 独立跨表聚合/全局搜索/报表（没有对应的单表，填不出 `BaseMapper<?>` 泛型）→ 单独建纯查询 `SearchMapper` + `SearchMapper.xml`（**不继承 `BaseMapper`**），对应 `SearchService` 也**不继承 `IService`**。

## 6. 为什么 `.in(!ids.isEmpty(), ...)` 是高危线上坑？（空集合语义反转）

直接给 `.in()` 或 `.notIn()` 传空集合，SQL 会拼出非法的 `IN ()` / `NOT IN ()` 报错。很多人为了省事，顺手都加上 MP 的首参开关 `condition`，但这会在集合为空时引发**完全相反的业务语义**：

| 写法 | 集合含义 | 集合为 `[]` 时跳过条件的结果 | 是否正确 |
| :--- | :--- | :--- | :--- |
| `.notIn(!blockIds.isEmpty(), col, blockIds)` | **黑名单排除**（全集 \ ∅ = 全集） | 不拼条件 → 查全表（没人被拉黑） | ✅ 正确 |
| `.in(!topicIds.isEmpty(), col, topicIds)` | **白名单交集**（全集 ∩ ∅ = ∅） | 不拼条件 → **退化为查全表**（本应返回空） | ❌ 高危越权 / OOM |

- **线上后果**：白名单 `in` 跳过条件后，`WHERE` 约束消失，轻则把整张表加载进内存引发 OOM / 慢查询，重则导致**未授权数据全量泄露**（如查「当前用户有权限的文档 ID 列表」为空时返回了所有人的文档）。
- **统一规范**：`notIn` 判空用 `condition` 跳过；凡是白名单 `in`（含 `LambdaQueryWrapper.in`、`selectBatchIds`、XML `<foreach>` 拼 `IN`），必须在查库前**提前短路 `return List.of()`**，既守住空集语义，又省一次无效 DB IO。

## 7. 为什么 `.select(单字段)` 仍返回实体，以及 `selectOne` vs `selectList` 的拆壳差异？

很多人写完 `.select(Topic::getId)` 容易误以为会直接拿到 `Long` 或 `List<Long>`，其实 **MP 只裁剪了 SQL 的 `SELECT` 列，并没有改变 `BaseMapper<T>` 绑定的实体映射类型 `T`**——框架仍会实例化实体对象 `T`，把查出的单列塞进去，其余未查字段保持 Java 默认值 `null`。

明白了“永远先返回实体外壳”，再对比单条与多条查询，两者本质上是完全同款的套路，只差**拆不拆集合外壳**：

| 对比项 | `selectOne`（查 1 条） | `selectList`（查多条） |
| :--- | :--- | :--- |
| **MP 返回值** | 单个实体 `T`（无结果返回 `null`） | 实体列表 `List<T>`（无结果返回空集合 `[]`，绝不为 `null`） |
| **怎么取出单字段** | 判 `null` 后直接 `topic.getId()` | `List<T>` 不能直接调 getter，需接 `.stream().map(Entity::getXxx).toList()` 挨个拆壳（把中间变量 `list` 省掉写在一句里） |
| **线上边界坑** | 要求最多命中 1 行，命中多行直接抛 `TooManyResultsException`；若过滤列无唯一索引，习惯补 `.last("LIMIT 1")` 或改 `selectOne(w, false)` 兜底 | 拆出 ID 列表后如果继续走白名单 `.in()`，必须先 `if (ids.isEmpty()) return List.of();` 短路 |

## 8. 关系表取消点赞用物理删除还是 `@TableLogic`？（`@TableLogic + UNIQUE KEY` 经典坑）

对于点赞、收藏、关注这类「开关型关系表」（表上带 `UNIQUE KEY(note_id, user_id)`）：

- **高危反例：`@TableLogic` + `UNIQUE KEY` 直接冲突**
  - `@TableLogic` 下调用 `delete(...)` 只是把该行改成 `deleted = 1`，**记录仍留在表里并占着唯一索引坑位**。
  - 用户再次点赞走 `INSERT IGNORE` 时，会直接撞上唯一索引返回 `0`，导致**取消后永远再也赞不上**。

| 业务诉求 | 推荐方案 | 幂等与并发保障 |
| :--- | :--- | :--- |
| **不需要恢复（绝大多数点赞/关注/收藏）** | **物理 `delete(LambdaQueryWrapper)`** | 删完释放唯一键，反复“赞 → 取消 → 再赞”永远干净；靠 `deleted > 0` 再扣计数保幂等 |
| **需要恢复 / 保留首次点赞时间** | 加普通业务字段 `status`（`1=已赞 / 0=已取消`），**不加 `@TableLogic`** | 取消走 `WHERE ... AND status = 1` 改 `0`，恢复走 `WHERE ... AND status = 0` 改 `1`（靠 `rows > 0` 保幂等） |
| **大厂推荐算法需完整历史轨迹** | **状态表 + 行为流水表拆分** | 关系表继续物理增删保主链路性能，每次行为额外写无唯一键的流水表 / MQ / 埋点 |
