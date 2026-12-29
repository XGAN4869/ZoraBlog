# Spring 事务写法速查

## `@Transactional` 参数、传播行为与失效坑速查

| 检查项 | 正确写法 / 行为 | 踩坑后果 |
| :--- | :--- | :--- |
| **回滚异常范围** | `@Transactional(rollbackFor = Exception.class)` | 不写时默认只回滚 `RuntimeException`/`Error`，受检异常（`IOException`/`SQLException`）**不回滚** |
| **方法可见性** | 必须是 `public` 且非 `final`/`static` | 非 `public` 或 `final` 方法 AOP 代理不拦截，事务失效 |
| **同类自调用** | 拆到独立 Service Bean（如 `UserCleanupTask` 调 `UserCleanupService`） | `this.methodB()` 绕过 Spring 代理外衣，事务失效 |
| **异常捕获位置** | `catch` 后必须重抛，或把 `try-catch` 写在**外层调用方** | 事务内部吞掉异常，代理会以为正常结束而直接 `COMMIT` |
| **事务传播（默认 `REQUIRED`）** | 外层有事务时内层直接加入同生共死（如 `cleanupUser` 调 `cleanupBatch`）；需独立提交用 `REQUIRES_NEW` | 混用传播级别容易导致预期外回滚或部分提交 |
| **事务边界与局限** | 事务内只做短小 DB 操作；磁盘删文件 / RPC / 发消息放最后或事务外 | 外部操作**无法随 DB 回滚**；长事务占锁拖垮连接池；新开线程因 `ThreadLocal` 隔离拿不到事务上下文 |

## `autocommit = 1` vs `@Transactional` 对照

| 模式 | 锁行为与边界 | 适用场景 |
| :--- | :--- | :--- |
| 无 `@Transactional`（MySQL 默认 `autocommit = 1`） | 每条 SQL 仍是独立微事务：**执行时照样加行锁，跑完立刻 `COMMIT` 放锁** | 单条独立 `INSERT` / 条件 `UPDATE` |
| 加 `@Transactional` | ① 多条 SQL 同生共死；② `FOR UPDATE` 等行锁**一直持有到方法结束 `COMMIT/ROLLBACK`** | 多表写（删关注 + 减粉丝数）、`SELECT ... FOR UPDATE` + `UPDATE` |

## 常用代码模板

```java
// 1. 多表原子写：删关系 + 减计数
@Transactional(rollbackFor = Exception.class)
public void unfollow(Long me, Long targetId) {
    int deleted = followMapper.delete(new LambdaQueryWrapper<Follow>()
            .eq(Follow::getUserId, me)
            .eq(Follow::getFollowUserId, targetId));
    if (deleted > 0) {
        userMapper.update(new User(), new LambdaUpdateWrapper<User>()
                .eq(User::getId, targetId)
                .gt(User::getFansCount, 0)
                .setSql("fans_count = fans_count - 1"));
    }
}

// 2. 先查加锁再改：必须放进 @Transactional，否则查完立刻放锁等于白锁
@Transactional(rollbackFor = Exception.class)
public void redeemCouponAndPay(Long userId, Long couponId, BigDecimal price) {
    Account account = accountMapper.selectByIdForUpdate(userId);
    Coupon coupon = couponMapper.selectByIdForUpdate(couponId);
    if (coupon.getStatus() != 0 || account.getBalance().compareTo(price) < 0) {
        throw new BusinessException("余额或优惠券不可用");
    }
    couponMapper.markUsed(couponId);
    accountMapper.deductBalance(userId, price);
}
```
