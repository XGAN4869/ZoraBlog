# InnoDB 锁机制、间隙锁与死锁原理必看

> 以下规则默认基于 MySQL **RR（可重复读）** 隔离级别；若切到 **RC（读已提交）**，InnoDB 基本不加间隙锁（并发更高、死锁更少，但不防幻读）。

## 1. 先分清「格子」和「空隙」（最核心）

InnoDB 的行级锁全挂在 **B+ 树索引** 的「格子（真实行）」和「空隙（相邻行之间的空白地）」上：

```text
(-∞, 10)   [10]   (10, 20)   [20]   (20, 30)   [30]   (30, +∞)
  空隙      格子     空隙      格子     空隙      格子     空隙
```

**两个都是真锁，只是拦的对象完全不同：**

| 锁类型 | 锁在哪 | 两事务撞上时（上锁阶段） | 真正拦的是谁？ |
| :--- | :--- | :--- | :--- |
| **记录锁（Record Lock）** | 真实行 `[10]` | 看 S/X 性格：`S+S` 兼容，**沾 X 就互斥排队** | 拦别人对**这一行**加锁读 / 改 / 删（防写冲突） |
| **间隙锁（Gap Lock）** | 空白地 `(10, 20)` | **不管 S 还是 X，彼此永远兼容** | **只拦别人往这片空地里 `INSERT`**（防幻读） |
| **临键锁（Next-Key Lock）** | `(10, 20]` 左开右闭 | **拆成「前间隙 + 当前记录」各自判冲突** | 既不让改 `[20]`，也不让往 `(10, 20)` 插新行 |

> **最容易记混的 3 个「不拦截」：**
> 1. **间隙锁之间互不拦**：A 给 `(10, 20)` 贴了封条，B 也能贴封条，俩人 `FOR UPDATE` 都能进；
> 2. **只有「自己」能插（前提没别人也贴封条）**：只有 A 贴封条时 A 自己能 `INSERT`；**如果 A、B 都贴了封条再各自 `INSERT`，瞬间死锁**；
> 3. **没人挂间隙锁时，`INSERT` 之间互不拦**：**注意 `INSERT` 不是“插完才加锁”，而是在执行过程中就涉及加锁**——插前先申**插入意向锁**（彼此兼容，只怕撞别人间隙锁），若触发唯一键冲突还会对冲突行加 **S 锁**校验，插完再给新行加 **X 记录锁**。

一句话刻进脑子：
- **记录锁** = “这行已经在那了，我正在动它，**沾 X 谁都别碰**。”
- **间隙锁** = “这片空地虽然没人，但我刚按 `WHERE` 圈了地，**别人也能一起贴封条，但谁也不能踩着别人的封条往里 `INSERT`**。”

## 2. 为什么要有间隙锁？一个场景秒懂「幻读」

假设表里目前只有两条数据：`age = 10`、`age = 30`。事务 A 开启事务，把 `age > 20` 的用户全设为 VIP：

```sql
UPDATE user SET vip = 1 WHERE age > 20;
```

- **如果没有间隙锁（只有记录锁）**：
  - 记录锁只能锁住**已经存在**的 `age = 30`。
  - 事务 A 还没提交，事务 B 往 `(20, 30)` 缝里插了一条 `INSERT INTO user(age, vip) VALUES (25, 0);` 并提交。
  - **后果 1（幻读）**：A 明明刚把 `age > 20` 全改成 VIP，同一事务再当前读，竟凭空冒出一条 `age = 25, vip = 0` 的漏网之鱼。
  - **后果 2（主从不一致）**：主库 `25` 号是 `vip = 0`，但 B 先提交、A 后提交，按提交顺序写 binlog 到从库重放时变成先插 `25` 再全改 `age > 20`，从库 `25` 号变成 `vip = 1`，主从直接分裂。
- **加上间隙锁后**：A 执行 `UPDATE` 时顺手把 `(20, 30)`、`(30, +∞)` 贴上封条，B 的 `INSERT (25, 0)` 被拦在门外等 A 提交完才能插，漏网之鱼和主从分裂一起消灭。

### 防幻读谁来干？MySQL 兜底 vs 代码职责

- **普通 `SELECT`（快照读）**：不加锁，MySQL 靠 **MVCC** 读同一份快照防幻读。
- **加锁读 / `UPDATE` / `DELETE`（当前读）**：必须看最新数据，MySQL 在 RR 级别靠 **间隙锁 / 临键锁** 自动让冲突 `INSERT` 排队防幻读。
- **写代码结论**：你**完全可以**并发一边 `INSERT`、一边加锁读/改/删，**防幻读是 MySQL 自动兜底的**；写代码真正要操心的是间隙锁的副作用——**避开死锁和锁表卡顿**。

## 3. InnoDB 加锁规则总览与退化规律（面试必背）

前提：**RR 隔离级别 + 等值加锁查询**（`FOR UPDATE` / `FOR SHARE` / `UPDATE` / `DELETE`），索引已有数据为 `10、20、30、40`：

| 索引类型 | 查询条件 | 记录锁 | 间隙锁 | Next-Key 锁 | 最终加锁范围 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **唯一索引（命中）** | `age = 20` | `[20]` | — | — | `[20]` |
| **唯一索引（未命中）** | `age = 25` | — | `(20, 30)` | — | `(20, 30)` |
| **普通索引（命中）** | `age = 20` | — | `(20, 30)` | `(10, 20]` | `(10, 20]` + `(20, 30)` |
| **普通索引（未命中）** | `age = 25` | — | `(20, 30)` | — | `(20, 30)` |
| **无可用索引** | `age = 20` | — | — | 全表聚簇索引各临键区间 | **可能覆盖全表（锁表）** |

**面试两句必背口诀（兼容性 + 退化规则）：**

- **锁的兼容性**：记录锁 `S/S` 兼容、`S/X` 与 `X/X` 互斥；纯间隙锁之间**均兼容**，但阻止插入；`Next-Key` 锁 = **前面的间隙锁 + 当前记录锁**，判断冲突时**拆开判断**。
- **锁的退化规则**：默认按临键锁扫描——**唯一索引命中**退化为纯记录锁；**普通索引命中**锁临键区间并向右扫，遇首个不匹配值（`30`）退化为右侧间隙锁 `(20, 30)`；**两种索引未命中**均只锁间隙。

**普通索引等值加锁直觉图**（表里 `age` 索引存着 `10(id=1)`、`20(id=2)`、`20(id=5)`、`30(id=8)`，执行 `UPDATE ... WHERE age = 20`）：

```svg
<svg viewBox="0 0 740 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Next-Key 临键锁与退化间隙锁数轴示意">
  <style>
    .t { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--foreground); }
    .sub { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--muted-foreground); font-size: 12.5px; }
    .line { stroke: var(--border); stroke-width: 2.5; }
    .lock-bar { stroke: var(--primary); stroke-width: 5; stroke-linecap: round; }
    .gap-bar { stroke: var(--primary); stroke-width: 4; stroke-dasharray: 7 5; }
    .node { fill: var(--card); stroke: var(--foreground); stroke-width: 2; }
    .node-hit { fill: var(--accent); stroke: var(--primary); stroke-width: 2.4; }
    .badge { fill: var(--secondary); stroke: var(--border); stroke-width: 1; rx: 6; }
  </style>
  <line x1="30" y1="86" x2="710" y2="86" class="line" />
  <line x1="126" y1="86" x2="280" y2="86" class="lock-bar" />
  <line x1="304" y1="86" x2="458" y2="86" class="lock-bar" />
  <line x1="482" y1="86" x2="626" y2="86" class="gap-bar" />

  <rect x="138" y="20" width="130" height="40" class="badge" />
  <text x="203" y="38" text-anchor="middle" class="t" font-size="13" font-weight="650">临键锁 (10, 20(2)]</text>
  <text x="203" y="54" text-anchor="middle" class="sub">左开右闭 · 锁行+缝</text>

  <rect x="312" y="20" width="136" height="40" class="badge" />
  <text x="380" y="38" text-anchor="middle" class="t" font-size="13" font-weight="650">临键锁 (20(2), 20(5)]</text>
  <text x="380" y="54" text-anchor="middle" class="sub">两个 20 之间已锁死</text>

  <rect x="488" y="20" width="136" height="40" class="badge" />
  <text x="556" y="38" text-anchor="middle" class="t" font-size="13" font-weight="650">退化间隙 (20(5), 30)</text>
  <text x="556" y="54" text-anchor="middle" class="sub">开区间 · 放过 30</text>

  <circle cx="110" cy="86" r="14" class="node" />
  <text x="110" y="124" text-anchor="middle" class="t" font-size="14" font-weight="600">10 (id=1)</text>
  <text x="110" y="144" text-anchor="middle" class="sub">左邻居 · 不锁</text>

  <circle cx="292" cy="86" r="15" class="node-hit" />
  <text x="292" y="124" text-anchor="middle" class="t" font-size="14" font-weight="700">20 (id=2)</text>
  <text x="292" y="144" text-anchor="middle" class="sub">命中 · 锁住</text>

  <circle cx="470" cy="86" r="15" class="node-hit" />
  <text x="470" y="124" text-anchor="middle" class="t" font-size="14" font-weight="700">20 (id=5)</text>
  <text x="470" y="144" text-anchor="middle" class="sub">命中 · 锁住</text>

  <circle cx="642" cy="86" r="14" class="node" />
  <text x="642" y="124" text-anchor="middle" class="t" font-size="14" font-weight="600">30 (id=8)</text>
  <text x="642" y="144" text-anchor="middle" class="sub">右邻居 · 刹车不锁</text>
</svg>
```

> 补两句高频追问：**① 为什么锁要挂在 B+ 树索引上？** 因为叶子节点有序串联，才有明确的格子与空隙；没索引只能扫主键聚簇树锁全表。**② 悲观锁 vs 乐观锁是什么关系？** S/X、记录锁、间隙锁全是**悲观锁**（真向 MySQL 申请物理锁）的底层零件；**乐观锁**压根不提前加锁，靠业务字段 `WHERE version = ?` 验冲突。

## 4. 阻塞 vs 死锁，以及最经典的 `FOR UPDATE` 死锁

- **两阶段锁（2PL）**：同一事务里，锁按 SQL 顺序逐个加上，**直到 `COMMIT` / `ROLLBACK` 才一次性全释放**（所以事务越短越好）。
- **单向排队（`B → A`）** = 正常阻塞；**双向互等（`A ⇄ B`）** = **死锁**。
- **死锁三要素**：① 攥着第一把锁不松 + ② 再抢第二把锁 + ③ 双方等待成环。

### 经典死锁：用 `FOR UPDATE` 给「不存在的行」做新增防重

```mermaid
sequenceDiagram
    participant A as 事务 A
    participant DB as InnoDB (唯一索引空隙)
    participant B as 事务 B
    A->>DB: SELECT ... FOR UPDATE (查不到行)
    DB-->>A: 授予间隙锁 Gap Lock (攥着不放)
    B->>DB: SELECT ... FOR UPDATE (查不到行)
    DB-->>B: 间隙锁互不拦 -> 同样授予 Gap Lock
    A->>DB: INSERT (申插入意向锁)
    Note over A,DB: 撞上 B 的封条 -> 阻塞等 B
    B->>DB: INSERT (申插入意向锁)
    Note over B,DB: 撞上 A 的封条 -> 互等成环, 瞬间死锁!
```

### 防死锁 3 条铁律（破环即归零）

1. **新增防重绝不用 `FOR UPDATE`**：改用 `UNIQUE KEY + INSERT IGNORE`（绕开间隙锁 + 插入意向锁成环）。
2. **多表 / 多行全项目固定同一加锁顺序**：如先明细表后主表、转账永远先锁 `min(fromId, toId)` 再锁 `max(fromId, toId)`，数学上永不成环。
3. **`WHERE` 走唯一索引 + 单条条件 `UPDATE` + 短事务**：只拿 1 把记录锁，且绝不在 `@Transactional` 里调耗时外部 HTTP 接口。

### 必分清：锁（Lock）vs 唯一约束（`UNIQUE`）

| 概念 | 解决的本质问题 | 常见误区 |
| :--- | :--- | :--- |
| **锁（Lock）** | **并发操作如何协调**（排队顺序、防写冲突与幻读） | 锁本身不限制重复——若表里没给手机号建 `UNIQUE`，两个并发 `INSERT` 就算乖乖排队，照样插进两条相同手机号 |
| **唯一约束（`UNIQUE`）** | **哪些重复数据不允许存在**（数据完整性红线） | 靠唯一索引从根源定死防重规则，InnoDB 在 `INSERT` 过程中遇重键自动校验并拦住 |
