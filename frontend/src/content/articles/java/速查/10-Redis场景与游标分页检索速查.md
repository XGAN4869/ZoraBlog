# Redis 场景与游标分页检索速查

## Redis 适用场景 vs 禁区速查表

| 归类 | 典型场景 | 常用结构 / 策略 |
| :--- | :--- | :--- |
| ✅ 公共榜单快照 | 首页发现流（`FeedRankTask` 每 10 分钟预计算） | `List` 存多版本 `feed:snapshot:{v}` + `latest_version` + TTL 40min，只存 `noteId` 回库查详情 |
| ✅ 热点详情缓存 | 笔记详情、用户主页、字典配置 | `String` / `Hash`，Cache-Aside（未中查库回写） |
| ✅ 高频原子计数 | 点赞/收藏/评论数、大 V 粉丝数、UV | `INCR` / `DECR` / `HyperLogLog`，异步定时落库 |
| ✅ 会话与限流 | 登录 Token、验证码、接口限流（如 1s 限 2 次） | `String` + `EX` TTL / Lua 计数 |
| ✅ 分布式锁 | 多实例定时任务防重复跑 | `SET key val NX EX` |
| ✅ 短期去重集合 | 已读标记、拉黑集、共同关注交集 | `Set`（`SISMEMBER` / `SINTER`） |
| ❌ 不适合预存快照 | 关注流、站内搜索、强实时权限列表 | 改走 MySQL 实时游标分页 |

## 复合游标分页速查（XML & MP 双版本）

| 规则 | 写法 |
| :--- | :--- |
| 排序与游标一致 | `ORDER BY create_time DESC, id DESC` 对应 `create_time < ? OR (create_time = ? AND id < ?)` |
| `hasMore` 判断 | 固定查 `limit = size + 1`；查回 `> size` 则截断，`hasMore = false` 时 `nextCursor = ""` |
| 多 Tab 协议防串页 | Base64URL 首段带 Tab/sort 前缀（如 `note\|hot\|hotScore\|id\|rankTime`），不匹配直接返 `400` |
| 热度衰减冻结 | SQL 用 `CAST(... AS DECIMAL(30,6))`，Java 用 `BigDecimal#toPlainString()` 存游标并冻结 `rankTime` |

```xml
<!-- XML 版复合游标（注意 < 转义为 &lt;） -->
<if test="p.cursorTime != null">
    AND (
        n.create_time &lt; #{p.cursorTime}
        OR (n.create_time = #{p.cursorTime} AND n.id &lt; #{p.cursorId})
    )
</if>
ORDER BY n.create_time DESC, n.id DESC
LIMIT #{p.limit}
```

```java
// MP 版复合游标（.or() 必须包在 .and(w -> ...) 内）
wrapper.eq(Note::getStatus, 1)
       .and(cursorTime != null, w -> w.lt(Note::getCreateTime, cursorTime)
               .or(o -> o.eq(Note::getCreateTime, cursorTime)
                         .lt(Note::getId, cursorId)))
       .orderByDesc(Note::getCreateTime, Note::getId)
       .last("LIMIT " + (size + 1));
```

## 全文检索 `FULLTEXT (ngram)` vs `LIKE` 分流速查

| 输入特征 | 走哪条 SQL | 避坑点 |
| :--- | :--- | :--- |
| 每段 token `>= 2` 字且仅含中/英/数字 | `MATCH(title, content) AGAINST(#{kw} IN NATURAL LANGUAGE MODE)` | **禁止用 `BOOLEAN MODE`**（`C++` 的 `++` 会报语法错） |
| 单字 / 含短 token（如 `"A B"`）/ 含符号（如 `"C++"`） | `title LIKE #{kwLike} ESCAPE '!'` | **不可先去空格再判长度**；Service 提前转义 `%` `_` `!` |

## 关键词高亮与 emoji 切分模板

```java
// 按 code point 步进（不能用 start++，否则会切进 UTF-16 emoji 代理对内部）
public List<int[]> findLiteralRanges(String text, String word) {
    if (text == null || word == null || text.isEmpty() || word.isEmpty()) {
        return List.of();
    }
    List<int[]> ranges = new ArrayList<>();
    int lastStart = text.length() - word.length();
    for (int start = 0; start <= lastStart; start = text.offsetByCodePoints(start, 1)) {
        if (text.regionMatches(true, start, word, 0, word.length())) {
            ranges.add(new int[]{start, start + word.length()});
        }
    }
    return ranges; // 左闭右开 UTF-16 char 下标，与前端 JS substring 一致；返回结构化片段防 XSS
}
```
