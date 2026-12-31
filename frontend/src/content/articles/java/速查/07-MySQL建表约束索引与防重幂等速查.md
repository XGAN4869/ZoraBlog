# MySQL 建表约束、索引与防重幂等速查

## 建表约束与索引关键字速查

| 关键字 | 唯一 / NULL / 数量规定 | 底层与命名规范 | 什么时候建 & 坑点 |
| :--- | :--- | :--- | :--- |
| `PRIMARY KEY (id)` | **非空 + 唯一**；每表**只能 1 个** | 聚簇 B+ 树（叶子存整行）；固定 `id` | 所有表统一单调自增 `BIGINT` 主键（防页分裂、方便 MP 操作） |
| `UNIQUE KEY` | **唯一、允许 `NULL`**；每表可多个 | 二级 B+ 树；命名 `uk_列1_列2` | 业务硬防重（手机号、点赞联合键）；**联合唯一列必须 `NOT NULL`**（MySQL 允许多个含 `NULL` 组合重复） |
| `KEY` / `INDEX` | **可重复、可 `NULL`**；每表可多个 | 二级 B+ 树；命名 `idx_列1_列2` | 纯加速高频 `WHERE`/`ORDER BY`/`IN`（`KEY` 与 `INDEX` 完全等价）；单表控 **3~5 个**，低区分度列不单建 |
| `FULLTEXT INDEX ... WITH PARSER ngram` | 无唯一约束；支持中文分词 | 倒排索引；命名 `ft_列名` | 解 `LIKE '%词%'` 死结，`ngram_token_size = 2`，不走 B+ 树 |
| 逻辑关联 vs `FOREIGN KEY` | 应用层校验 vs 物理外键约束 | 线上多用逻辑关联 | **逻辑删除是 `UPDATE`，不触发 `ON DELETE`** |

## 联合索引与 `EXPLAIN` 速查

| 维度 | 速查规则 |
| :--- | :--- |
| **列顺序口诀** | **等值（`=`）放前面，范围（`>` / `<`）与排序（`ORDER BY`）放后面** |
| **常见失效** | 违背最左前缀、左模糊 `%x`、索引列做函数/计算、隐式类型转换、`OR` 一侧无索引 |
| **`EXPLAIN` 盯 5 列** | `select_type`（警惕 `DEPENDENT SUBQUERY`）、`type`（`const/ref/range` 好，警惕 `ALL`）、`key`（实际命中索引）、`rows`（预估扫描行）、`Extra`（`Using index` 好，警惕 `Using filesort` / `Using temporary`） |

### 后端日常用 `EXPLAIN` 排查：直接看真实操作

> **`EXPLAIN` 绝不写进 Flyway 或 Java 代码！** 它是你在 Navicat / MySQL 命令行里手动跑一下、看完就关的检查命令。

**第 1 步：去 IDEA 控制台抄真正发给 MySQL 的 SQL**（XML 和 `LambdaQueryWrapper` 都会打出来）

```text
# 下面 3 行是没开 @Transactional 时的常规连接池信息，完全正常，直接跳过不看：
Creating a new SqlSession
SqlSession [...] was not registered for synchronization because synchronization is not active
JDBC Connection [...] will not be managed by Spring

# 只看带箭头的这 3 行！
==>  Preparing: SELECT id FROM tb_user WHERE status = 3 AND deleted = 0 AND cancel_effective_time <= ? ORDER BY id LIMIT ?
==> Parameters: 2026-12-29T14:25:30(LocalDateTime), 100(Integer)   # 按顺序对应上面的两个 ?
<==      Total: 0                                                  # 这次查出 0 行
```

**第 2 步：把 `?` 换成具体值，贴到 `mysql>` 命令行或 Navicat，前面加个 `EXPLAIN` 回车**

```sql
EXPLAIN
SELECT id FROM tb_user
WHERE status = 3 AND deleted = 0
  AND cancel_effective_time <= '2026-12-29 14:25:30'
ORDER BY id LIMIT 100;
```

**第 3 步：直接看 MySQL 返回的体检表**

```text
+----+-------------+---------+-------+----------------------------+------------+------+------------------------------------+
| id | select_type | table   | type  | possible_keys              | key        | rows | Extra                              |
+----+-------------+---------+-------+----------------------------+------------+------+------------------------------------+
|  1 | SIMPLE      | tb_user | range | idx_status,idx_cancel,...  | idx_status |    8 | Using index condition; Using where |
+----+-------------+---------+-------+----------------------------+------------+------+------------------------------------+
```

- **`select_type`**：`SIMPLE` 表示简单单表查；如果看到 **`DEPENDENT SUBQUERY`**，说明外层每查出一行、内层子查询都要循环重跑一次，数据量大时会慢。
- **`type`**（性能 `const > ref > range > index > ALL`）：这里是 `range`（走了索引范围扫，健康）；出现 **`ALL`** 就是全表扫描，得加索引或改 SQL。
- **`key` & `rows`**：实际命中了 `idx_status`，预计只扫 **8 行**（非常轻）。
- **`Extra`**：没有出现 `Using filesort`（额外排序），说明 `ORDER BY id` 顺着索引直接就排好了。
- 右下角常见的 `1 row in set (0.85 sec)` 只是连远程库的网络耗时，`EXPLAIN` 没真的跑查询。

### 索引设计与多步查询 4 条铁律

1. **按 SQL 条件设计**：优先盯 **`WHERE` 和 `ORDER BY`**，`SELECT` 字段仅在高频大列表需要避开回表时按需做**覆盖索引**。
2. **每条 SQL 独立选索引**：一次接口发两次 SQL，各自独立挑索引——可用不同索引，也可按**最左前缀**复用同一联合索引。
3. **`stream().map()` 与索引无关**：Java 层的 `.stream().map(Comment::getId).toList()` 纯在 **JVM 内存**里跑，不碰数据库索引。
4. **`IN` 能走索引，但只认自己 `WHERE` 里的列**：先查一级评论拿到 `id` 列表，再查二级回复 `WHERE parent_id IN (...)`——**应建 `KEY idx_parent_id (parent_id)`**，主键 `id` 索引完全替代不了 `parent_id`。

## 并发防重方案速查

| 需求语义 | 方案 | 冲突表现 |
| :--- | :--- | :--- |
| 幂等静默跳过（点赞、收藏） | `UNIQUE KEY` + **`INSERT IGNORE`** | 冲突不抛异常，返回影响行数 `0` |
| 撞重中断报错（手机号注册） | `UNIQUE KEY` + **普通 `INSERT`** | 冲突抛 `DuplicateKeyException` 回滚事务 |
| 取消点赞 / 取关扣计数 | `delete(wrapper)` 判 `deleted > 0` + 原子 `-1` | 防止重复取消把计数扣成负数 |

## 可直接复制的模板

```sql
-- 1. 多对多防重关联表（独立主键 + 联合唯一索引 + 反向查询索引）
CREATE TABLE tb_follow (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    follow_user_id BIGINT NOT NULL,
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_follow (user_id, follow_user_id),
    INDEX idx_user_create (user_id, create_time),
    INDEX idx_follow_create (follow_user_id, create_time)
);

-- 2. 单句幂等插入（XML 或 @Insert）
INSERT IGNORE INTO tb_note_like (user_id, note_id, create_time)
VALUES (#{userId}, #{noteId}, NOW());
```

```java
// 3. 点赞：仅 inserted > 0 时原子 +1
@Transactional(rollbackFor = Exception.class)
public void like(Long userId, Long noteId) {
    int inserted = noteLikeMapper.insertIgnore(userId, noteId);
    if (inserted > 0) {
        noteMapper.update(null, new LambdaUpdateWrapper<Note>()
                .eq(Note::getId, noteId)
                .setSql("like_count = like_count + 1"));
    }
}

// 4. 取消点赞：仅 deleted > 0 时原子 -1 且防负
@Transactional(rollbackFor = Exception.class)
public void unlike(Long userId, Long noteId) {
    int deleted = noteLikeMapper.delete(new LambdaQueryWrapper<NoteLike>()
            .eq(NoteLike::getUserId, userId)
            .eq(NoteLike::getNoteId, noteId));
    if (deleted > 0) {
        noteMapper.update(null, new LambdaUpdateWrapper<Note>()
                .eq(Note::getId, noteId)
                .gt(Note::getLikeCount, 0)
                .setSql("like_count = like_count - 1"));
    }
}
```
