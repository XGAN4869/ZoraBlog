# 后端字段 Null 与默认值设计规约

> **一句话总原则**：建表时**能用默认值绝不用 `NULL`**；只有**「还没发生的时间」**和**「加了 `UNIQUE KEY` 的可选字段」**才保留 `NULL`。

---

## 一、建表选型：哪些用默认值，哪些留 `NULL`？

| 类别 | 典型字段 | 推荐定义 | 核心原因 |
| :--- | :--- | :--- | :--- |
| 用默认值 | 树形父 ID / 状态 / 计数（`parent_id`、`status`、`like_count`） | **`NOT NULL DEFAULT 0`** | `0` 语义明确，消灭 NPE 与 `IS NULL` / `=` 混用 |
| ^ | 普通文本（`avatar`、`bio`、`remark`） | **`NOT NULL DEFAULT ''`** | 空串代表“未填写”，Java 与前端都省判空 |
| 保留 `NULL` | 还没发生的时间（`pay_time`、`cancel_apply_time`） | **允许 `NULL`** | 未发生没有对应时间，强填假日期（如 `1970-01-01`）易算错 |
| ^ | 带 `UNIQUE KEY` 的可选字段（`phone`、`openid`） | **允许 `NULL`** | 未绑定的人若全存 `''`，第 2 人就会唯一键冲突；MySQL 唯一索引允许多个 `NULL` 并存 |

> **关键细节**：想让 `parent_id` 绝对不出现 `NULL`，必须写 **`NOT NULL DEFAULT 0`**（缺 `NOT NULL` 时，显式传入 `NULL` 仍会被写入）。

---

## 二、`parent_id NOT NULL DEFAULT 0` 的 4 个收益

1. **Java / Stream 不炸 NPE**：`Collectors.groupingBy(Comment::getParentId)` 直接安全运行，顶级记录自然落到 `0L` 组。
2. **SQL 写法统一**：查顶级记录直接 `WHERE parent_id = 0`（`.eq(Comment::getParentId, 0L)`），不用区分 `IS NULL` 和 `=`。
3. **索引更干净**：避免多个 `NULL` 在唯一索引与统计中的特殊行为。
4. **唯一前提**：不建指向本表的物理 `FOREIGN KEY`（表里没有 `id = 0` 的行），互联网后端通常本就不建物理外键，团队统一约定 `0` 表示“无 / 顶级”即可。

---

## 三、带 `UNIQUE KEY` 的可选列（`phone` / `openid`）留 `NULL` 怎么防坑？

平时几乎不会拿 `phone`、`openid` 做 `groupingBy` 分组，真正需要防的只有 **2 个点**，以及 **1 个顺带的统计红利**：

1. **写库防唯一键冲突（最常见）**
   - 前端未填写手机号时，如果传了空字符串 `""` 而不是 `null`，直接入库会导致第 2 个未绑定用户触发 `Duplicate entry ''` 报错。
   - **规约**：入库前统一把空字符串 `""` 转成 `null`；解绑时显式用 `LambdaUpdateWrapper` 的 `.set(User::getOpenid, null)` 置空（参见 [MyBatis-Plus 机制与避坑速查](12-MyBatis-Plus机制与避坑速查.md)）。
2. **Stream `toMap` 防 NPE**
   - 不要写 `toMap(User::getId, User::getPhone)`——只要有一条记录 `phone` 为 `null`，`Collectors.toMap` 底层会直接抛 `NullPointerException`（详见 [Java 集合与 Stream `null` 速查](03-Java集合Stream与多态速查.md)）。
   - **规约**：统一写 `toMap(User::getId, Function.identity(), (a, b) -> a)` 存整个 `User` 对象（对象不为 `null`），或改用普通 `for` 循环 `HashMap.put`。
3. **统计反而是帮手**
   - 统计“有多少人已绑定手机号”时，MySQL 的 `COUNT(phone)` **会自动跳过 `NULL`**，直接得出已绑定人数；如果存的是空字符串 `''`，反而会把未绑定的也算进去。
