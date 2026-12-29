# SpringTask 定时任务速查

> 先破除一个误区：Mapper 上的 `@Select` 只是 MyBatis 的查询 SQL，本身不会定时执行。真正让方法按时跑起来的是 SpringTask 三件套：**启动类 `@EnableScheduling` + Bean（`@Component`） + 方法 `@Scheduled`**。

## 1. 三种触发模式选型

| 属性 | 触发规则 | 典型场景 |
| :--- | :--- | :--- |
| `cron = "..."` | 按日历时间点触发（支持 `${配置键:默认值}`） | 每天凌晨 3 点清数据、每 10 分钟刷缓存 |
| `fixedRate = ms` | 固定频率：从上一次**开始**时间算间隔 | WebSocket 心跳检测（每 30s） |
| `fixedDelay = ms` | 固定延迟：从上一次**结束**时间算间隔（不重叠） | 通知合并批量下发（间隔 300ms） |

## 2. 项目 5 个定时任务速览

| 任务类与方法 | 作用 | 触发配置 |
| :--- | :--- | :--- |
| `UserCleanupTask#cleanup()` | 清理冷静期到期的注销账号 | `cron = "${user.cancel.cleanup-cron:0 0 * * * ?}"` |
| `NoteCleanupTask#cleanup()` | 物理删除已逻辑删除超 30 天的笔记 | `cron = "${note.delete.cron:0 0 3 * * ?}"` |
| `FeedRankTask#rank()` | 重算首页发现流快照写入 Redis | `cron = "${feed.discover.cron:0 */10 * * * ?}"` |
| `WsSessionManager#heartbeat()` | WebSocket 心跳与死连接清理 | `fixedRate = 30_000L` |
| `NotificationPushListener#flush()` | 站内通知合并批量推送 | `fixedDelay = 300L` |

## 3. 标准分批清理模板（防内存打爆 + 防死循环）

```java
// 1. 启动类开启调度总开关
@SpringBootApplication
@EnableScheduling
public class CommunityShareApplication { ... }

// 2. 定时任务类必须注册成 Bean（@Component）
@Component
@RequiredArgsConstructor
public class UserCleanupTask {
    @Value("${user.cancel.batch-size:100}")
    private int batchSize;
    private final UserMapper userMapper;
    private final UserCleanupService userCleanupService;

    @Scheduled(cron = "${user.cancel.cleanup-cron:0 0 * * * ?}")
    public void cleanup() {
        while (true) {
            List<Long> ids = userMapper.selectExpiredCancelIds(LocalDateTime.now(), batchSize);
            if (ids == null || ids.isEmpty()) break;
            int done = 0;
            for (Long id : ids) {
                try {
                    userCleanupService.cleanupUser(id); // 拆到独立 Service Bean 走事务代理
                    done++;
                } catch (Exception e) {
                    log.error("清理失败 userId={}", id, e);
                }
            }
            if (done == 0) break; // 本批全失败立即终止，防止无限死循环重查同一批数据
        }
    }
}
```
