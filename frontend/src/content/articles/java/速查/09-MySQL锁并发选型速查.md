# MySQL 锁并发选型速查

## SQL 加锁行为与防幻读分工

| SQL 语句 | 读取方式 | 加锁行为 |
| :--- | :--- | :--- |
| 普通 `SELECT ...` | MVCC 快照读 | **不加锁**，也不会被写锁阻塞 |
| `SELECT ... FOR SHARE` | 当前读 | 加 S 锁（共享读：读读兼容、读写互斥） |
| `SELECT ... FOR UPDATE` | 当前读 | 加 X 锁（排他写：沾 X 就互斥排队） |
| `UPDATE` / `DELETE` | 当前读 | 对命中索引加 X 锁（RR 级别没走索引会**锁全表**） |
| `INSERT` | 写入 | **执行过程即加锁**：插前申插入意向锁过间隙锁，遇唯一键冲突加 S 锁校验，插完给新行加 X 记录锁 |

> **为什么写代码不用自己手动防幻读？**
> 防幻读是 **MySQL 在默认 RR 级别下自动兜底**的：普通 `SELECT` 靠 **MVCC 快照**，加锁读/改/删靠 **间隙锁 / 临键锁** 自动把冲突的并发 `INSERT` 拦在门外排队。
> **写代码选锁只操心两件事**：① 防并发把业务数据改错（超卖、覆盖、重复写）；② 避开间隙锁副作用（**死锁**与**锁表卡顿**）。

### RR 等值加锁范围速查（索引 `10、20、30、40`）

| 索引与命中 | 查询条件 | 最终加锁范围 | 退化要点 |
| :--- | :--- | :--- | :--- |
| 唯一索引（命中） | `age = 20` | `[20]` | 退化为纯记录锁，并发最高 |
| 唯一索引（未命中） | `age = 25` | `(20, 30)` | 退化为纯间隙锁（彼此兼容、只拦插入） |
| 普通索引（命中） | `age = 20` | `(10, 20]` + `(20, 30)` | 临键锁 + 右遇首个不匹配值 `30` 退化为间隙锁 |
| 普通索引（未命中） | `age = 25` | `(20, 30)` | 退化为纯间隙锁 |
| 无可用索引 | `age = 20` | 全表临键区间 | 扫描全表加锁，极易锁表超时 |

- **速判口诀**：记录锁 `S/S` 兼容、沾 `X` 互斥；纯间隙锁之间均兼容但拦 `INSERT`；`Next-Key` 拆成「前间隙 + 当前记录」分别判冲突。

## 并发读写 6 场景选型速查

```mermaid
flowchart TD
    START{"并发读写场景"}
    START -->|"日常列表 / 详情查"| READ["普通 SELECT (MVCC 无锁)"]
    START -->|"新增防重 (点赞/关注/收藏/注册)"| INS["UNIQUE KEY + INSERT IGNORE (绝不用 FOR UPDATE)"]
    START -->|"修改已有行"| UPD{"冲突类型?"}
    UPD -->|"防超卖 / 限频 / 状态机"| ATOM["单条条件 UPDATE (WHERE 门槛 + 判 rows > 0)"]
    UPD -->|"跨分钟编辑防旧页覆盖"| OPT["乐观锁 version (WHERE version = old)"]
    UPD -->|"高冲突 + Java 多步计算"| PESS["@Transactional + FOR UPDATE (固定顺序)"]
```

| 业务场景 | 推荐方案 | 防什么并发 bug | 为什么安全 / 不会死锁或幻读 |
| :--- | :--- | :--- | :--- |
| **1. 日常列表 / 详情查** | 普通 `SELECT` | 读写互相阻塞 | 走 MVCC 快照读不加锁，事务内读同一份快照也不幻读 |
| **2. 抢券 / 扣库存 / 改粉丝数** | **单条条件原子 `UPDATE`** | 超卖、扣成负数、丢失更新 | 1 条 SQL 打包「当前读 + 门槛判断 + 写入」；主键只拿 **1 把记录锁**，0 死锁 |
| **3. 限频改昵称 / 状态机流转** | **单条条件 `UPDATE`** | 并发连点绕过 30 天限制、重复取消 | 不用先查再改，MySQL 执行 `UPDATE` 时直接按最新行判 `WHERE`，后到的线程自动排队看新值并失败（`rows == 0`） |
| **4. 点赞 / 关注 + 取消** | **`UNIQUE KEY` + `INSERT IGNORE` / `DELETE`** | 重复插入、重复加减计数 | 唯一索引兜底防重；**绕开了 `FOR UPDATE` 查空行拿间隙锁再 `INSERT` 的经典死锁** |
| **5. 双端编辑草稿 / 改配置** | **乐观锁 `version`** | 跨分钟旧页面覆盖新保存 | 不长时间占 DB 锁；提交时 `WHERE version = ?` 原子比对，版本不对直接 `rows == 0` 提示刷新 |
| **6. 钱包转账 / 打赏 / 核销券** | **`@Transactional` + `FOR UPDATE`** | 高冲突多行多表算错余额 | 锁定的是**已存在的唯一主键行**（纯记录锁不锁缝），且全站固定 `min -> max` 顺序加锁，永不成环 |

## 4 套通用骨架模板（照槽填空）

### 模板 1：单条条件 `UPDATE`（首选，防超卖 / 状态机 / 限频）

```text
LambdaUpdateWrapper
    ├── 定位条件：修改谁？（主键 / 唯一索引）
    ├── 业务条件：允许修改吗？（库存 > 0 / 状态匹配 / 时间到期）
    ├── 修改内容：修改成什么？（.set / .setSql 原子加减）
    └── 结果判定：rows == 0 表示目标不存在或不满足业务门槛
```

```java
// 需触发 MetaObjectHandler 自动填充 updateTime 时首参传 new Entity()，否则传 null 最干净
int rows = xxxMapper.update(new Entity(),
    new LambdaUpdateWrapper<Entity>()
        .eq(Entity::getId, id)          // 1. 定位目标
        .gt(Entity::getCount, 0)        // 2. 业务门槛
        .setSql("count = count - 1")    // 3. 修改内容（或 .set(...)）
);
if (rows == 0) {
    throw new BusinessException("不满足条件或已被并发处理");
}
```

### 模板 2：乐观锁 `version`（跨分钟读多写少防旧页覆盖）

```text
乐观锁 version
    ├── 读取阶段：查详情并把 oldVersion 带给前端（不加锁）
    ├── 定位条件：修改谁？（id = ?）
    ├── 版本门槛：期间没人改过吗？（version = oldVersion）
    ├── 修改内容：更新业务字段 + version = version + 1
    └── 结果判定：rows == 0 表示已被别人抢先保存 -> 提示刷新
```

```java
int rows = xxxMapper.update(new Entity(),
    new LambdaUpdateWrapper<Entity>()
        .eq(Entity::getId, id)              // 1. 定位目标
        .eq(Entity::getVersion, oldVersion) // 2. 版本门槛
        .set(Entity::getContent, content)   // 3. 修改业务字段
        .setSql("version = version + 1")    // 4. 版本号自增
);
if (rows == 0) {
    throw new BusinessException("数据已被更新，请刷新后重试");
}
```

### 模板 3：`@Transactional` + `FOR UPDATE`（高冲突 + 多步/多行计算）

```text
悲观锁 FOR UPDATE（只锁已有行，绝不用于新增防重）
    ├── 事务边界：@Transactional 包住全流程（绝不调耗时 HTTP）
    ├── 加锁顺序：多行按主键 min -> max 固定顺序，永不成环
    ├── 当前读锁：主键命中 + .last("FOR UPDATE")（纯记录锁）
    ├── 业务校验：Java 层基于最新值做复杂判断 / 精细报错
    └── 执行修改：同事务持锁期内落库，提交时统一放锁
```

```java
@Transactional(rollbackFor = Exception.class)
public void doWithForUpdate(Long id) {
    // 1. 加锁读最新行（多行时按 Math.min -> Math.max 顺序依次锁）
    Entity target = xxxMapper.selectOne(new LambdaQueryWrapper<Entity>()
            .eq(Entity::getId, id)
            .last("FOR UPDATE"));
    // 2. Java 层复杂校验 / 精细提示
    if (target == null || !canOperate(target)) {
        throw new BusinessException("不满足操作条件");
    }
    // 3. 持锁期内安全更新
    xxxMapper.update(new Entity(), new LambdaUpdateWrapper<Entity>()
            .eq(Entity::getId, id)
            .set(Entity::getStatus, NEW_STATUS));
}
```

### 模板 4：`UNIQUE KEY` + `INSERT IGNORE` / `DELETE`（新增防重 + 联动计数）

```text
唯一约束防重（点赞 / 收藏 / 关注 / 防重注册）
    ├── 表层防线：先建 UNIQUE KEY 决定「哪些重复不允许存在」
    ├── 原子落库：新增用 INSERT IGNORE，取消用 DELETE
    ├── 幂等判定：影响行数 > 0 才算本次真正生效
    └── 联动更新：先明细表后主表（全站同顺序），主表 .setSql 原子加减
```

```java
// ① 新增（点赞 / 关注）：靠 UNIQUE KEY + INSERT IGNORE 天然防重
@Transactional(rollbackFor = Exception.class)
public void createIdempotent(Long userId, Long targetId) {
    int inserted = relationMapper.insertIgnore(userId, targetId);
    if (inserted > 0) {
        mainMapper.update(new Main(), new LambdaUpdateWrapper<Main>()
                .eq(Main::getId, targetId)
                .setSql("count = count + 1"));
    }
}

// ② 删除（取消点赞 / 取消关注）：不需恢复时首选物理 delete + 返回值 > 0 保幂等
@Transactional(rollbackFor = Exception.class)
public void removeIdempotent(Long userId, Long targetId) {
    int deleted = relationMapper.delete(new LambdaQueryWrapper<Relation>()
            .eq(Relation::getUserId, userId)
            .eq(Relation::getTargetId, targetId));
    if (deleted > 0) {
        mainMapper.update(new Main(), new LambdaUpdateWrapper<Main>()
                .eq(Main::getId, targetId)
                .gt(Main::getCount, 0)
                .setSql("count = count - 1"));
    }
}

// ③ 若业务需要「留痕 / 恢复」：改用普通 status 字段翻状态（绝不加 @TableLogic）
// int rows = relationMapper.update(null, new LambdaUpdateWrapper<Relation>()
//         .eq(Relation::getUserId, userId).eq(Relation::getTargetId, targetId)
//         .eq(Relation::getStatus, 1).set(Relation::getStatus, 0));
// if (rows > 0) { /* 主表 count - 1 */ }
```

> **红线提醒**：带 `UNIQUE KEY(user_id, target_id)` 的关系表**绝不能直接加 `@TableLogic`**——逻辑删除后行仍占着唯一索引坑位，用户再次点赞执行 `INSERT IGNORE` 会撞唯一键返回 `0`，导致**永远再也赞不上**。

## 6 大高频场景代码模板

### 场景 1：抢优惠券 / 扣库存（防超卖、防扣成负数）

- **为什么安全**：`UPDATE` 走当前读（一定读到已提交最新库存），且主键等值命中只加 **1 把 X 记录锁**。两个并发请求同时扣最后 1 件库存时，后一个必须等前一个提交后再验 `stock > 0`，此时库存已成 `0`、条件不成立返回 `rows == 0`，**天然防超卖且 0 死锁**。

```java
// 扣库存 / 抢券（MP LambdaUpdateWrapper 写法，fans_count / stock 同理）
int rows = couponMapper.update(new Coupon(), new LambdaUpdateWrapper<Coupon>()
        .eq(Coupon::getId, couponId)
        .gt(Coupon::getStock, 0)                  // 门槛条件放进 WHERE
        .setSql("stock = stock - 1"));            // 数据库原子扣减，绝不先查后算
if (rows == 0) {
    throw new BusinessException("库存不足，手慢了");
}
```

### 场景 2：30 天限改昵称 / 订单状态流转（防并发连点重入）

- **为什么安全**：如果先 `SELECT` 判断时间再 `UPDATE`，两个毫秒级连点会同时通过判断；改成把时间门槛 / 旧状态直接写进 `UPDATE ... WHERE`，第一个改完推进时间/状态后，第二个排队进来条件自动失效（`rows == 0`）。

```java
// 例 A：30 天内限改一次昵称（防并发连点）
int rows = userMapper.update(new User(), new LambdaUpdateWrapper<User>()
        .eq(User::getId, me)
        .and(w -> w.isNull(User::getNicknameChangeableAt)
                   .or()
                   .le(User::getNicknameChangeableAt, now))
        .set(User::getNickname, newNickname)
        .set(User::getNicknameChangeableAt, now.plusDays(30)));
if (rows == 0) {
    throw new BusinessException("30 天内仅可修改一次昵称");
}

// 例 B：状态机流转防重复支付/取消（仅允许从 待支付 -> 已取消）
int updated = orderMapper.update(new Order(), new LambdaUpdateWrapper<Order>()
        .eq(Order::getId, orderId)
        .eq(Order::getStatus, STATUS_UNPAID)
        .set(Order::getStatus, STATUS_CANCELLED));
if (updated == 0) {
    return; // 已被其他请求处理过，幂等返回
}
```

> **并非唯一解：改已有行也能用 `FOR UPDATE`（MP Lambda 写法）**
> 真正不能用 `FOR UPDATE` 的只有「新增防重（行不存在）」；改已有行时两者都安全，差别只在开销与提示精度：
> - **只需成/败结果** → 首选上方**单条条件 `UPDATE`**（1 次 SQL、微秒持锁、无需显式长事务）；
> - **需要读旧值给精细提示（如“还剩 X 天”）或顺带写流水** → 用 `@Transactional` + `LambdaQueryWrapper.last("FOR UPDATE")`（**漏加 `@Transactional` 锁会立刻失效**）：

```java
@Transactional(rollbackFor = Exception.class)
public void updateNicknameWithForUpdate(Long me, String newNickname) {
    // 主键命中 + FOR UPDATE 退化为纯记录锁，不锁空隙
    User user = userMapper.selectOne(new LambdaQueryWrapper<User>()
            .select(User::getId, User::getNicknameChangeableAt)
            .eq(User::getId, me)
            .last("FOR UPDATE"));
    if (user == null) {
        throw new BusinessException("用户不存在");
    }
    LocalDateTime now = LocalDateTime.now();
    if (user.getNicknameChangeableAt() != null && user.getNicknameChangeableAt().isAfter(now)) {
        long days = ChronoUnit.DAYS.between(now, user.getNicknameChangeableAt()) + 1;
        throw new BusinessException("还需等待 " + days + " 天后才可修改昵称");
    }
    userMapper.update(new User(), new LambdaUpdateWrapper<User>()
            .eq(User::getId, me)
            .set(User::getNickname, newNickname)
            .set(User::getNicknameChangeableAt, now.plusDays(30)));
}
```

### 场景 3：点赞 / 收藏 / 关注与取消（新增防重 + 防重复改计数）

- **核心分工（别把锁和防重混为一谈）**：**锁（Lock）**解决「并发操作如何协调」，**唯一约束（`UNIQUE`）**解决「哪些重复数据不允许存在」。若表没建 `UNIQUE`（如注册手机号、点赞联合键），就算并发 `INSERT` 加锁排队，照样能插进重复数据。
- **为什么不用 `FOR UPDATE`**：查不存在的点赞行用 `FOR UPDATE` 会给双方都发兼容的间隙锁，接着两边 `INSERT` 必死锁。改用**唯一索引 `UNIQUE KEY (user_id, note_id)` + `INSERT IGNORE`**，唯一约束定死防重，只有真正插进去的那一次返回 `inserted == 1` 才累加计数；取消同理看 `deleted > 0`。

```java
// 1. 点赞 / 关注（表上必须建 UNIQUE KEY uk_user_target(user_id, target_id)）
@Transactional(rollbackFor = Exception.class)
public void follow(Long me, Long targetId) {
    // INSERT IGNORE 重复时返回 0，不抛异常、不走间隙锁死锁
    int inserted = followMapper.insertIgnore(me, targetId);
    if (inserted > 0) {
        // 先明细表后主表（全站统一顺序防多表死锁）
        userMapper.update(new User(), new LambdaUpdateWrapper<User>()
                .eq(User::getId, targetId)
                .setSql("fans_count = fans_count + 1"));
    }
}

// 2. 取消关注（用 deleted > 0 防并发连点把粉丝数扣两次）
@Transactional(rollbackFor = Exception.class)
public void unfollow(Long me, Long targetId) {
    int deleted = followMapper.delete(new LambdaQueryWrapper<Follow>()
            .eq(Follow::getUserId, me)
            .eq(Follow::getTargetId, targetId));
    if (deleted > 0) {
        userMapper.update(new User(), new LambdaUpdateWrapper<User>()
                .eq(User::getId, targetId)
                .gt(User::getFansCount, 0)
                .setSql("fans_count = fans_count - 1"));
    }
}
```

### 场景 4：双端编辑草稿 / 后台改配置（跨分钟防旧页面覆盖）

- **为什么用乐观锁不用 `FOR UPDATE`**：用户编辑草稿可能长达几分钟，绝对不能开着数据库事务占锁；把 `version` 随详情一起返给前端，提交时带回 `oldVersion` 做条件更新。期间若另一端已保存（`version` 已 +1），本次更新 `rows == 0`，优雅提示刷新即可。

```java
// 提交编辑时携带页面加载时的 oldVersion
int rows = draftMapper.update(new Draft(), new LambdaUpdateWrapper<Draft>()
        .eq(Draft::getId, draftId)
        .eq(Draft::getVersion, oldVersion)
        .set(Draft::getContent, newContent)
        .setSql("version = version + 1"));
if (rows == 0) {
    throw new BusinessException("内容已在其他设备更新，请刷新后重试");
}
```

### 场景 5：钱包转账 / 打赏（高冲突多行计算 + 固定顺序 0 死锁）

- **为什么必须 `FOR UPDATE` 且要排序**：转账需要先把最新余额读进 Java 校验（含手续费/限额/流水等复杂逻辑），单条 SQL 装不下；用 `FOR UPDATE` 按主键锁**已存在的钱包行**（退化为纯记录锁，不锁空隙，也不怕中途被改或产生幻读）。
- **防死锁关键**：A 转给 B 和 B 转给 A 同时发生时，若各自先锁自己再锁对方必成环死锁；**统一按 `min(id) → max(id)` 排序加锁**，数学上永不成环。

```java
@Transactional(rollbackFor = Exception.class)
public void transfer(Long fromId, Long toId, BigDecimal amount) {
    // 1. 固定按主键从小到大加锁（砍死成环条件 -> 0 死锁）
    Long firstId = Math.min(fromId, toId);
    Long secondId = Math.max(fromId, toId);
    Account a1 = accountMapper.selectByIdForUpdate(firstId);
    Account a2 = accountMapper.selectByIdForUpdate(secondId);

    Account from = fromId.equals(firstId) ? a1 : a2;
    if (from.getBalance().compareTo(amount) < 0) {
        throw new BusinessException("余额不足");
    }

    // 2. 事务内只做纯 DB 操作，绝不调外部耗时 HTTP 接口
    accountMapper.addBalance(fromId, amount.negate());
    accountMapper.addBalance(toId, amount);
    ledgerMapper.insert(TransferLedger.of(fromId, toId, amount));
}
```

```sql
-- 对应 Mapper XML（主键命中退化为纯记录锁，不锁空隙）
SELECT id, balance FROM tb_account WHERE id = #{id} FOR UPDATE;
```

### 场景 6：两大高频踩坑反例（避开死锁与锁表）

```java
// ❌ 反例 1：事务里对「不存在的行」FOR UPDATE + INSERT -> 高并发瞬间死锁！
// Follow f = followMapper.selectForUpdate(me, targetId); // 未命中 -> 双方都拿到兼容间隙锁
// if (f == null) followMapper.insert(...);               // 双方 INSERT 撞对方封条 -> 死锁
// ✅ 改法：见场景 3，直接 UNIQUE KEY + INSERT IGNORE

// ❌ 反例 2：WHERE 没走索引的 UPDATE / DELETE，或在事务里调耗时 HTTP
// UPDATE tb_order SET status = 2 WHERE remark = 'test';  // remark 无索引 -> RR 锁全表行+缝，堵死所有 INSERT！
// ✅ 改法：WHERE 必须命中索引（优先主键/唯一索引）；外部 HTTP 调用移到 @Transactional 之外
```
