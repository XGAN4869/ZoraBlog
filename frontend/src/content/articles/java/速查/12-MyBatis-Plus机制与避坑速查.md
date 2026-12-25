# MyBatis-Plus 机制与避坑速查

> 只留最常问、最容易踩雷的 **5 个底层结论**，不啰嗦。

---

## 一、`null` 在不同位置代表什么？

记一句话理解 `update(entity, wrapper)`：**第 1 参给 `SET` 供料，第 2 参给 `WHERE`（也可 `.set`）供料；谁传 `null` 就是不用谁。**

| 位置 / 写法 | 真实含义 | 核心坑点 |
| :--- | :--- | :--- |
| `update(null, wrapper)` | 不用实体，全交给 `wrapper` | 安全；想把字段改回 `NULL` 或只改 1~2 列时常用 |
| `update(entity, null)` | **没有 `WHERE` 条件** | **高危全表更新！** 哪怕设了 `entity.setId(1L)` 照样改全表 |
| `entity.setXxx(null)` | 默认**忽略**该字段 | `updateById` 传 `null` 会保留原值，改不回 `NULL` |
| `wrapper.set(Col, null)` | 显式生成 `SET col = NULL` | 数据库列为 `NOT NULL` 时直接报错 |
| `.isNull(Col)` | 生成 `WHERE col IS NULL` | 不能写 `.eq(Col, null)`，SQL 里 `= NULL` 永远不成立 |

---

## 二、为什么 `update(null, wrapper)` 不触发自动填充？

- Java 层的 `MetaObjectHandler` 必须拿到一个**实体对象**才能反射写入 `updateTime`。
- 首参传 `null` 时没有载体，自动填充直接跳过（若表上配了 `ON UPDATE CURRENT_TIMESTAMP`，其他列变动时 MySQL 会兜底刷新，但不要依赖它）。
- **结论**：需要触发自动填充时，首参传 `new User()`，或直接在 Wrapper 里写 `.set(User::getUpdateTime, LocalDateTime.now())`。

---

## 三、`User::getNickname` 在 Stream 和 LambdaWrapper 里有什么区别？

长相一模一样，底层干的事完全不同：

- **Stream 里**（`users.stream().map(User::getNickname)`）：**真调用** getter 方法，取出内存里的字段**值**。
- **LambdaWrapper 里**（`.eq(User::getNickname, name)`）：**不调用** getter，而是读取 `SFunction` 元数据拿到方法名 `getNickname` → 去掉 `get` 转下划线 → 得到数据库**列名** `nickname`（编译期防拼错）。

---

## 四、为什么手写 XML 时 `@TableLogic` 等注解会失效？

- **注解只在“自动生成 SQL”时生效**：`@TableName`、`@TableField`、`@TableLogic` 都是给 MP 拼 SQL 用的；手写 XML 跳过了 MP 拼装器，直接走原生 MyBatis，所以逻辑删除必须自己补 `AND deleted = 0`。
- **插件在“执行 SQL”时拦截**：分页插件、防全表更新插件挂在 MyBatis 拦截器链上，对手写 XML **依然生效**。

---

## 五、两个高频线上大坑（直接记结论）

1. **白名单 `in` 绝不能写 `.in(!ids.isEmpty(), col, ids)`**
   - 集合为空时跳过条件，会变成**没有 `WHERE` 查全表**（数据泄露 / OOM）。
   - **结论**：黑名单 `notIn` 可以用首参开关跳过；白名单 `in` / `selectBatchIds` 必须提前 `if (ids.isEmpty()) return List.of();`。
2. **点赞 / 关注这类带 `UNIQUE KEY` 的关系表，别用 `@TableLogic`**
   - 逻辑删除只是把 `deleted` 改成 `1`，**行还占着唯一索引坑位**，用户取消后再次点赞会撞唯一键失败。
   - **结论**：不需要恢复的关系表直接**物理删除**；需要保留状态就用普通业务字段 `status`，别加 `@TableLogic`。
