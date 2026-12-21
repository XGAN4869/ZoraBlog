# MySQL 常用语句、函数与迁移速查

## SQL 8 步执行顺序

```mermaid
flowchart LR
    A["1. FROM / JOIN"] --> B["2. WHERE (不可用别名)"]
    B --> C["3. GROUP BY (保留 NULL)"]
    C --> D["4. HAVING (可用聚合/别名)"]
    D --> E["5. SELECT (算表达式)"]
    E --> F["6. DISTINCT"]
    F --> G["7. ORDER BY"]
    G --> H["8. LIMIT"]
```

| 顺序 | 子句 | 能用什么 / 避坑点 |
| :--- | :--- | :--- |
| 1 | `FROM / JOIN / ON` | 先确定表与关联结果 |
| 2 | `WHERE` | 逐行过滤；**不能用 `SELECT` 别名和聚合函数**；纯过滤列不必进 `SELECT` 和 `Row` |
| 3 | `GROUP BY` | 分组；**不会丢弃 `NULL`**（所有 `NULL` 归为独立一组） |
| 4 | `HAVING` | 过滤分组；可用聚合；MySQL 扩展支持引用 `SELECT` 别名（如 `hotScore`） |
| 5 | `SELECT` | 计算列与起别名；等价于投影 `.map()` |
| 6 | `DISTINCT` | 去重 |
| 7 | `ORDER BY` | 排序；可用 `SELECT` 别名与聚合 |
| 8 | `LIMIT` | 最后截断行数 |

## 常用函数与陷阱速查

| 函数 / 操作 | 作用 | 示例 / 避坑 |
| :--- | :--- | :--- |
| `COALESCE(col, 0)` | 遇 `NULL` 取备选默认值 | `LEFT JOIN` 回填防 `NOT NULL` 列写入报错 |
| `CAST(expr AS DECIMAL(30,6))` | 固定精度防浮点误差 | **`CAST(` 紧挨括号，不能加空格或换行** |
| `TIMESTAMPDIFF(HOUR, t1, t2)` | 计算时间差 | 结果 = **`t2 - t1`（后减前）** |
| `GREATEST(val, 0)` / `FLOOR(x)` / `POWER(a, b)` | 下限保护 / 向下取整 / 幂运算 | 热度衰减公式常用 |
| `COUNT(*)` vs `COUNT(col)` | 计总行数 vs 计非 `NULL` 行 | `LEFT JOIN` 无匹配时 `COUNT(*)` 算 `1`，`COUNT(col)` 算 `0` |
| `NOT IN (...)` | 集合排除 | **列表或子查询含任意 `NULL` 时整句返回空集**，必须加 `IS NOT NULL` |

## `ALTER TABLE` 改表速查

| 操作 | 语法 | 注意 |
| :--- | :--- | :--- |
| 加列 | `ADD COLUMN col INT NOT NULL DEFAULT 0 COMMENT '...' AFTER prev_col` | 逗号合并多步变更，只扫一次表 |
| 改列定义 | `MODIFY COLUMN col VARCHAR(128) NOT NULL` | 不改名，**必须写全完整约束** |
| 改列名 + 定义 | `CHANGE COLUMN old_name new_name BIGINT NOT NULL` | 同时改名与定义 |
| 加 / 删索引 | `ADD INDEX idx_name (c1, c2)` / `DROP INDEX idx_name` | 与 `ADD COLUMN` 合并在一条 `ALTER` 里执行 |

## 常用迁移与回填模板

```sql
-- 1. 单条 ALTER 合并加列与联合索引（Flyway 迁移）
ALTER TABLE tb_user
    ADD COLUMN fans_count INT NOT NULL DEFAULT 0 COMMENT '粉丝数' AFTER bio,
    ADD INDEX idx_status_fans_id (status, fans_count, id);

-- 2. 全表回填：必须用 LEFT JOIN + COALESCE，把 0 粉丝旧脏数据归零
UPDATE tb_user u
LEFT JOIN (
    SELECT follow_user_id, COUNT(*) AS cnt
    FROM tb_follow
    GROUP BY follow_user_id
) f ON f.follow_user_id = u.id
SET u.fans_count = COALESCE(f.cnt, 0);

-- 3. 百万大表分批回填（外层与子查询同时下推相同 ID 区间，每批 1000~10000 行）
UPDATE tb_user u
LEFT JOIN (
    SELECT follow_user_id, COUNT(*) AS cnt
    FROM tb_follow
    WHERE follow_user_id BETWEEN 1 AND 5000
    GROUP BY follow_user_id
) f ON f.follow_user_id = u.id
SET u.fans_count = COALESCE(f.cnt, 0)
WHERE u.id BETWEEN 1 AND 5000;
```
