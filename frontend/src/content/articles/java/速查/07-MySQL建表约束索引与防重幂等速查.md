# MySQL 建表约束、索引与防重幂等速查

## 建表约束与索引关键字速查

| 关键字 | 作用 | 坑点 |
| :--- | :--- | :--- |
| `PRIMARY KEY (id)` | 主键，非空且唯一，聚簇 B+ 树载体 | 多对多表推荐独立自增 `id` 方便 MP 操作 |
| `UNIQUE KEY uk_a_b (a, b)` | 联合唯一索引，数据库层并发防重 | **两列必须显式 `NOT NULL`**（MySQL 允许多个含 `NULL` 组合重复） |
| `KEY` / `INDEX` | 普通二级索引（两关键字等价） | 单表控制 3~5 个，低区分度列不单建 |
| `FULLTEXT INDEX ... WITH PARSER ngram` | 中文全文倒排索引 | `ngram_token_size = 2`，不走 B+ 树 |
| 逻辑关联 vs `FOREIGN KEY` | 应用层校验 vs 物理外键 | **逻辑删除是 `UPDATE`，不触发 `ON DELETE`**，线上多用逻辑关联 |

## 联合索引与 `EXPLAIN` 速查

| 维度 | 速查规则 |
| :--- | :--- |
| **列顺序口诀** | **等值（`=`）放前面，范围（`>` / `<`）与排序（`ORDER BY`）放后面** |
| **常见失效** | 违背最左前缀、左模糊 `%x`、索引列做函数/计算、隐式类型转换、`OR` 一侧无索引 |
| **`EXPLAIN` 盯 4 列** | `type`（目标 `const/ref/range`，警惕 `ALL`）、`key`（命中索引）、`rows`（扫描行）、`Extra`（`Using index` 好，警惕 `Using filesort`） |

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
