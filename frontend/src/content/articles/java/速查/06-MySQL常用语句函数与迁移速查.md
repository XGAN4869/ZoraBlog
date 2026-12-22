# MySQL 常用语句、函数与迁移速查

## DDL / DML / DQL 常用语句速查

一句话分清：**DDL 管表结构（Schema），DML 管表里的数据行（Rows），DQL 管查询**。

| 分类 | 全称 | 操作对象 | 高频命令 | 典型场景 |
| :--- | :--- | :--- | :--- | :--- |
| **DDL** | Data Definition Language（数据定义） | 数据库、表、字段、索引 | `CREATE` / `ALTER` / `DROP` / `TRUNCATE` | 建表、加改删字段、删表、清空整表 |
| **DML** | Data Manipulation Language（数据操作） | 表中的业务数据行 | `INSERT` / `UPDATE` / `DELETE` | 注册写入、改资料、删记录 |
| **DQL** | Data Query Language（数据查询） | 查询结果集（广义归入 DML） | `SELECT` | 点查、列表、分页、聚合统计 |

### 高频建表与 CRUD 最小模板

```sql
-- 1. DDL：建表（主键 + 自增 + 非空 + 默认时间）
CREATE TABLE users (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(100),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. DDL：改表（新增列：存量行默认补 NULL；删列/改列见下方 ALTER 速查）
ALTER TABLE users ADD COLUMN avatar VARCHAR(255);
ALTER TABLE users MODIFY COLUMN username VARCHAR(100) NOT NULL;
ALTER TABLE users DROP COLUMN email;

-- 3. DML：新增 / 修改 / 删除（UPDATE & DELETE 必须带 WHERE！且禁止拼接用户输入防 SQL 注入）
INSERT INTO users (username, phone, email) VALUES ('张三', '13800000001', 'a@example.com');
UPDATE users SET phone = '13900000001' WHERE id = 1;
DELETE FROM users WHERE id = 1;

-- 4. DQL：指定列 + 倒序分页
SELECT id, username, phone FROM users ORDER BY id DESC LIMIT 10 OFFSET 0;
```

### `DELETE` vs `TRUNCATE` vs `DROP` 速查

| 命令 | 归属 | 删除范围 | 支持 `WHERE` | 事务回滚 | 自增 ID |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `DELETE` | **DML** | 按条件删数据行，保留表结构 | ✅ 支持 | ✅ 可回滚 | 不重置 |
| `TRUNCATE` | **DDL** | 清空整表数据，保留表结构 | ❌ 不支持 | ❌ 隐式提交不可回滚 | 重置为 1 |
| `DROP` | **DDL** | 连表结构与数据一起销毁 | ❌ 不支持 | ❌ 隐式提交不可回滚 | 表已不存在 |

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
