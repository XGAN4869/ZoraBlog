# SQL 分类（DDL/DML）与数据库基础必看

前端转全栈时，最容易停留在「接请求 → 调 ORM → 返 JSON」的接口层。**会写接口不等于理解数据库**：ORM 的 `save()` / `update()` 只是替你发了 DML，而**表怎么建、字段类型和约束怎么定、表结构迭代怎么无损落地**，全靠理清 DDL 与 DML 的边界以及四块数据库底座。

## 1. DDL、DML 与 DQL 的本质边界

```mermaid
flowchart LR
    DDL1["1. DDL 建表建模 (CREATE TABLE)"] --> API["2. 后端接口 + 参数校验"]
    API --> DML["3. DML 写数据 / DQL 查数据 (INSERT / UPDATE / DELETE / SELECT)"]
    DML --> ITER["4. 业务迭代新增字段"]
    ITER --> MIG["5. Migration 托管 DDL 改表 (ALTER TABLE)"]
    MIG --> API
```

| 对比维度 | DDL（数据定义语言） | DML（数据操作语言） | DQL（数据查询语言） |
| :--- | :--- | :--- | :--- |
| **核心职责** | 定义与变更**表结构（Schema）** | 增删改表中的**业务数据（Rows）** | 读取与聚合数据（广义常归入 DML） |
| **操作对象** | 数据库、表、列、约束、索引 | 单行或多行记录 | 结果集投影 |
| **高频命令** | `CREATE`、`ALTER`、`DROP`、`TRUNCATE` | `INSERT`、`UPDATE`、`DELETE` | `SELECT` |
| **典型事务特性** | MySQL 中执行前会**隐式提交**，无法回滚 | 记 undo/redo log，支持事务提交与回滚 | 只读（快照读 / 当前读） |

一句话定性：**DDL 管“表长什么样”，DML 管“表里存什么数据”**。

## 2. 高频面试题：`DELETE` vs `TRUNCATE` vs `DROP`

| 维度 | `DELETE FROM t WHERE ...` | `TRUNCATE TABLE t` | `DROP TABLE t` |
| :--- | :--- | :--- | :--- |
| **SQL 分类** | **DML** | **DDL** | **DDL** |
| **删除内容** | 仅删符合条件的数据行，保留表结构与索引 | 清空整张表全部数据，保留表结构与索引定义 | **连表结构、索引与数据全部删除** |
| **能否回滚** | ✅ 记 undo log，事务内可 `ROLLBACK` | ❌ DDL 触发隐式提交，**不可回滚** | ❌ DDL 触发隐式提交，**不可回滚** |
| **自增主键** | `AUTO_INCREMENT` 计数继续递增（不重置） | `AUTO_INCREMENT` **重置从 1 开始** | 表已销毁 |
| **删除速度** | 逐行标记删除 + 写日志，大表慢 | 直接释放/重建数据页，极快 | 极快（生产最高危） |

> **为什么 `TRUNCATE` 清的是数据，却被归类为 DDL？**
> 因为它在存储引擎底层不是逐行删除记录，也不触发 `DELETE` 触发器与逐行 undo log，而是直接释放数据页并重建空表（等价于结构级重置），因此属于 **DDL**。

## 3. DDL 改表与 DML 写数据的 3 条线上红线

1. **`ALTER TABLE ADD COLUMN` 对存量行的影响**：
   - 如执行 `ALTER TABLE scores ADD COLUMN passed BOOLEAN;`（未指定 `DEFAULT`），表结构立刻多出一列，**所有存量历史行该列自动填 `NULL`**。
   - 生产加列若设为 `NOT NULL`，必须显式带 `DEFAULT` 默认值（如 `DEFAULT 0`），并在一条 `ALTER` 里逗号合并多个字段/索引变更，减少多次扫表。
2. **`UPDATE` / `DELETE` 漏写 `WHERE`**：
   - `UPDATE users SET phone = '...'` 或 `DELETE FROM users` 漏掉 `WHERE` 会直接改写/清空整张表，属于典型 P0 数据事故；写任何更新删除语句都必须先确认精确 `WHERE` 范围（必要时先用同条件 `SELECT` 验证行数）。
3. **防 SQL 注入**：
   - 任何用户输入绝不能字符串拼接进 SQL，必须统一走**参数化预编译**（MyBatis `#{}`、JDBC `PreparedStatement`、ORM 条件构造器）。

## 4. 后端必须补齐的 4 块数据库底座

| 底座能力 | 核心要解决什么问题 | 工程落地抓手 |
| :--- | :--- | :--- |
| **主键与索引** | 唯一标识记录 + 避免全表扫描拖垮查询 | 每张表必设主键（`BIGINT AUTO_INCREMENT` / 雪花 ID）；高频过滤与关联列（如订单表 `user_id`）建合适索引 |
| **数据库事务（ACID）** | 防止多步写操作出现“A 扣款成功、B 入账失败”的半截脏数据 | 理解原子性/一致性/隔离性/持久性，多步关联写用事务包裹，异常统一 `ROLLBACK` |
| **表关系建模** | 决定数据是否冗余、查询是否别扭 | 分清 **1:1**（主表+扩展表）、**1:N**（用户→订单，关联 ID 放“多”表）、**M:N**（订单↔商品，拆中间关联表） |
| **数据库迁移（Migration）** | 杜绝开发/测试/生产人肉改表导致环境结构漂移 | 把每次 DDL 沉淀为版本化迁移脚本，用 **Flyway / Liquibase**（Java）或 **TypeORM / Prisma Migrate**（Node）自动执行与追溯 |
