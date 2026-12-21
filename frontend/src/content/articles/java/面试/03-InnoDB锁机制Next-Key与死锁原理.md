# InnoDB 锁机制、Next-Key 区间与死锁原理

背完一堆锁名词还是说不清为什么会死锁，通常是因为把三个正交维度混成了一锅，或者没看清 InnoDB 的锁其实是**挂在 B+ 树索引的「格子」和「空隙」上的**。

## 锁的 3 个独立维度与 B+ 树载体

先拆清三个维度，它们可以自由组合，不是同级并列概念：
1. **设计思想**：悲观锁（先加锁再干活，如 `FOR UPDATE`） vs 乐观锁（不提前加锁，靠 `WHERE version = ?` 提交时验冲突）。
2. **互斥性质**：S 锁（共享读，`FOR SHARE`，读读兼容、读写互斥） vs X 锁（排他写，`FOR UPDATE` / `UPDATE` / `DELETE` / `INSERT`，独占）。
3. **锁定粒度**：表锁 vs 行级锁（**记录锁 Record Lock** 锁单条索引记录、**间隙锁 Gap Lock** 锁相邻记录间的开区间、**临键锁 Next-Key Lock** = 间隙锁 + 记录锁的左开右闭区间）。

**为什么行锁和间隙锁只能加在 B+ 树索引上？**
因为 B+ 树叶子节点按索引键严格有序且双向串联，天然存在「具体记录」和「两条记录之间的空隙」。这也直接解释了两个面试高频问题：
- **为什么 `WHERE` 无索引会锁全表？** 没二级索引可用时，InnoDB 只能沿着主键聚簇 B+ 树（无显式主键则走隐藏 `row_id`）全表扫描，RR 隔离级别下把沿途**所有行 + 所有间隙**全上临键锁直到 `COMMIT`。
- **为什么自增主键也会有间隙锁？** 一是业务锁大多加在普通二级索引（如 `age`、`author_id`）上；二是即使主键自增，仍可能因手动指定跳号 ID、并发领号后乱序提交或使用雪花 ID 导致新行插进旧 ID 间隙里。

## Next-Key 临键锁区间推演与退化规则

假设 RR（可重复读）隔离级别下，普通索引 `age` 叶子节点有序存着 `(age, id)` 二元组：`10(id=1)`、`20(id=2)`、`20(id=5)`、`30(id=8)`。注意**二级索引落脚点由 `(age, id)` 唯一确定**——先按 `age` 排，相同再按主键 `id` 排，新插记录只能落进唯一确定的那个缝隙，撞锁就原地阻塞。

现在执行 `UPDATE ... WHERE age = 20`，锁在 SQL 执行时**一次性全加好**，边界取表里真实存在的左右邻居：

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

  <!-- Axis -->
  <line x1="30" y1="86" x2="710" y2="86" class="line" />

  <!-- Locked intervals -->
  <line x1="126" y1="86" x2="280" y2="86" class="lock-bar" />
  <line x1="304" y1="86" x2="458" y2="86" class="lock-bar" />
  <line x1="482" y1="86" x2="626" y2="86" class="gap-bar" />

  <!-- Labels above intervals -->
  <rect x="138" y="20" width="130" height="40" class="badge" />
  <text x="203" y="38" text-anchor="middle" class="t" font-size="13" font-weight="650">临键锁 (10, 20(2)]</text>
  <text x="203" y="54" text-anchor="middle" class="sub">左开右闭 · 锁行+缝</text>

  <rect x="312" y="20" width="136" height="40" class="badge" />
  <text x="380" y="38" text-anchor="middle" class="t" font-size="13" font-weight="650">临键锁 (20(2), 20(5)]</text>
  <text x="380" y="54" text-anchor="middle" class="sub">两个 20 之间已锁死</text>

  <rect x="488" y="20" width="136" height="40" class="badge" />
  <text x="556" y="38" text-anchor="middle" class="t" font-size="13" font-weight="650">退化间隙 (20(5), 30)</text>
  <text x="556" y="54" text-anchor="middle" class="sub">开区间 · 放过 30</text>

  <!-- Nodes -->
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

1. 扫到 `20(id=2)` 命中 → 加临键锁 `(10, 20(id=2)]`；
2. 扫到 `20(id=5)` 命中 → 加临键锁 `(20(id=2), 20(id=5)]`（两个 `20` 中间的缝隙也锁死）；
3. 扫到 `30(id=8)` 不满足刹车 → **右边界退化为纯间隙锁 `(20(id=5), 30)`**，只锁缝隙、放过 `30` 本身。

**RR 下 Next-Key 锁的 4 条退化边界（面试必背）**：

| 查询条件 | 实际退化结果 | 并发表现 |
| :--- | :--- | :--- |
| 主键 / 唯一索引等值**命中** | 退化为**纯记录锁** `[5]` | 并发最高，不锁左右缝隙 |
| 主键 / 唯一索引等值**未命中** | 退化为**纯间隙锁** `(1, 5)` | 只防插入该区间，不锁邻居行 |
| 普通索引等值 / 范围查询 | 保持**临键锁** + 右边界间隙锁 | 锁命中记录与周围缝隙防幻读 |
| `WHERE` 无可用索引 | 全表聚簇索引临键锁（**锁全表**） | 极易阻塞与超时 |

**条件翻转（切换隔离级别）**：如果把隔离级别从 **RR** 降为 **RC（读已提交）**，InnoDB 一般不再加间隙锁（只留记录锁），并发度更高、间隙锁死锁大幅减少，代价是不防幻读。

## 两阶段锁、两阶段冲突与死锁原理

### 1. 两阶段锁协议（2PL）
同一事务内，行锁按 SQL 执行顺序**逐个加上**，但**不会在某条 `UPDATE` 跑完后释放**，而是统一等到事务 `COMMIT` 或 `ROLLBACK` 才一次性全放。因此事务里越靠前的锁持有越久——这也是事务必须短小的根本原因。

### 2. 格子 vs 空隙：最核心的锁冲突模型

面试最容易答反的一句话：**「间隙锁之间到底互不互斥？」——完全不互斥！**

```text
阶段 1 (上锁阶段):
  记录锁 vs 记录锁 ---> 沾 X 就排队 (同格互斥)
  记录锁 vs 间隙锁 ---> 互不干扰 (格与缝无关)
  间隙锁 vs 间隙锁 ---> 永远兼容, 绝不排队! (无论 S 还是 X)

阶段 2 (INSERT 插入阶段):
  INSERT 先申请「插入意向锁」---> 撞到别的事务的间隙锁就排队等待
  插入意向锁 vs 插入意向锁 ---> 互不拦截; 插完后只给新行加 X 记录锁
```

### 3. 死锁三要素公式与经典反例

**死锁 = ① 攥着第一把锁不松（2PL） + ② 再去抢第二把锁 + ③ 双方等待方向成环。** 只要破掉任意一条，死锁概率立刻归零。

用这个模型，一秒就能推导**为什么「用 `SELECT ... FOR UPDATE` 给不存在的记录做新增防重」必出死锁**：

```mermaid
sequenceDiagram
    participant A as 事务 A
    participant DB as InnoDB (唯一索引空隙)
    participant B as 事务 B
    A->>DB: SELECT ... FOR UPDATE (未命中)
    DB-->>A: 授予间隙锁 Gap Lock (攥住不放)
    B->>DB: SELECT ... FOR UPDATE (未命中)
    DB-->>B: 间隙锁彼此兼容 -> 同样授予 Gap Lock
    A->>DB: INSERT (申请插入意向锁)
    Note over A,DB: 被事务 B 的间隙锁阻塞等待
    B->>DB: INSERT (申请插入意向锁)
    Note over B,DB: 被事务 A 的间隙锁阻塞 -> 成环死锁!
```
1. 事务 A 和事务 B 同时查一条**不存在**的点赞记录 `FOR UPDATE` → 唯一索引等值未命中，双双退化为**同一个空隙的间隙锁** → 因为间隙锁之间永远兼容，**A 和 B 同时成功拿到锁**（攥锁不松）；
2. 接着 A 执行 `INSERT`，申请插入意向锁 → 被 B 手里的间隙锁卡住；
3. B 也执行 `INSERT`，申请插入意向锁 → 被 A 手里的间隙锁卡住 → **等待成环，InnoDB 瞬间报错死锁**！

**解死锁 3 条铁律**：① 新增防重绝不用 `FOR UPDATE`，改用 `UNIQUE KEY + INSERT IGNORE`；② 多行/多表加锁全项目固定顺序（如按主键从小到大）；③ `WHERE` 走唯一索引、单条条件 `UPDATE` 优先、持锁事务短小。
