# MySQL 锁并发选型速查

## SQL 语法与加锁行为速查

| SQL 语句 | 读取方式 | 加锁行为 |
| :--- | :--- | :--- |
| 普通 `SELECT ...` | MVCC 快照读 | **不加锁** |
| `SELECT ... FOR SHARE` | 当前读 | 加 S 锁（共享锁，读读兼容、读写互斥） |
| `SELECT ... FOR UPDATE` | 当前读 | 加 X 锁（排他锁，独占） |
| `UPDATE` / `DELETE` | 当前读 | 对命中索引记录加 X 锁（RR 无索引则锁全表） |
| `INSERT` | 写入 | 先申插入意向锁过间隙锁，插完给新行加 X 记录锁 |

## 并发读写 5 场景决策图

```mermaid
flowchart TD
    START{"并发读写场景"}
    START -->|"95% 日常查询"| READ["普通 SELECT (MVCC 快照读, 不加锁)"]
    START -->|"新增防重 (点赞/关注/注册)"| INS["UNIQUE KEY + INSERT IGNORE / INSERT (绝不用 FOR UPDATE)"]
    START -->|"修改已有行"| UPD{"修改复杂度?"}
    UPD -->|"简单门槛/计数扣减"| ATOM["单条条件 UPDATE (WHERE 判条件 + rows > 0)"]
    UPD -->|"跨分钟编辑防覆盖"| OPT["乐观锁 version (WHERE version = ?)"]
    UPD -->|"高冲突 + 跨多表 Java 计算"| PESS["@Transactional + FOR UPDATE (固定加锁顺序)"]
```

| 业务场景 | 直接选方案 | 必看铁律 |
| :--- | :--- | :--- |
| 95% 日常列表 / 详情查询 | 普通 `SELECT` | 走 MVCC 快照读，不阻塞写 |
| **新增防重**（点赞/收藏/关注/注册） | **`UNIQUE KEY` + `INSERT IGNORE`（或普通 `INSERT`）** | **绝不用 `FOR UPDATE`**（不存在时拿兼容间隙锁，再 `INSERT` 必死锁） |
| 简单门槛改已有行（扣库存/粉丝数/30天限改昵称） | **单条条件 `UPDATE`**（判 `rows > 0`） | 1 条 SQL 打包当前读 + 判断 + 修改，最稳最快 |
| 跨分钟读多写少防覆盖（双端改草稿） | **乐观锁 `version`** | `WHERE id = ? AND version = ?`，不提前持锁 |
| 高冲突 + 必须 Java 复杂多表计算（转账/核销券） | **`@Transactional` + `SELECT ... FOR UPDATE`** | **全项目固定加锁顺序**（如按主键 `min -> max`）+ 短事务 |

## 4 套可直接复制的代码模板

```java
// 1. 单条条件 UPDATE：30 天内限改一次昵称（防并发连点）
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
```

```sql
-- 2. 乐观锁：双端草稿编辑防覆盖
UPDATE tb_draft
SET content = #{content}, version = version + 1
WHERE id = #{id} AND version = #{oldVersion};
```

```java
// 3. 多行 FOR UPDATE：按主键从小到大固定顺序加锁，0 死锁
@Transactional(rollbackFor = Exception.class)
public void transfer(Long fromId, Long toId, BigDecimal amount) {
    Long first = Math.min(fromId, toId);
    Long second = Math.max(fromId, toId);
    accountMapper.selectByIdForUpdate(first);
    accountMapper.selectByIdForUpdate(second);
    // 校验余额后执行扣款与入账 UPDATE
}
```

```java
// 4. 新增防重：UNIQUE KEY + INSERT IGNORE（替代 FOR UPDATE）
int inserted = followMapper.insertIgnore(me, targetId);
if (inserted > 0) {
    userMapper.incrementFansCount(targetId);
}
```
