# MyBatis XML 标签与动态 SQL 速查

## MP 单表 vs 手写 XML 选型决策

```mermaid
flowchart TD
    Q{"需求涉及多表关联吗?"}
    Q -->|"单表 CRUD / 简单条件"| MP["MyBatis-Plus + LambdaQueryWrapper"]
    Q -->|"涉及多表 A + B"| B{"B 表用来干什么?"}
    B -->|"只补展示字段 (头像 / 是否点赞)"| SPLIT["MP 单表 LIMIT + Java IN 批量组装"]
    B -->|"决定过滤 / 排序 / 谁上榜 / 计算列"| XML["手写 XML (DB 算完再 LIMIT) -> Row"]
```

| 场景 | 选型 | 返回类型 |
| :--- | :--- | :--- |
| 单表 CRUD、简单条件查询、批量 `selectBatchIds` | MyBatis-Plus `LambdaQueryWrapper` | `Entity` / `List<Entity>` |
| 关联表**只补展示字段**（头像、是否点赞） | MP 单表 `LIMIT` + Java `IN` 批量组装 | `Entity` → `VO` |
| 关联表**决定过滤/排序/谁上榜**、聚合计算列（`hotScore`）、公共可见性片段 | 手写 XML | `XxxRow` / `List<XxxRow>` |

## Mapper 划分与继承 `BaseMapper` / `IService` 速查

**判断标准不是「用不用 XML」，而是「有没有对应一张具体的数据库表（实体类）」**：

| 场景 | Mapper 是否继承 `BaseMapper<T>` | Service 是否继承 `IService<T>` | 放哪里 |
| :--- | :--- | :--- | :--- |
| 单表基础操作（如 `tb_user` / `tb_follow`） | ✅ `extends BaseMapper<User>` | ✅ 可继承 `IService<User>` | **1 张表严格建 1 个 Mapper** |
| 单表 + 自定义复杂 XML（如热搜词、笔记关联作者） | ✅ **完全共存**（继承 `BaseMapper<T>` + 写 XML 方法） | ✅ 可继承 | 放主表对应 Mapper + 同名 XML |
| 独立跨表查询（如全局搜索、报表，无对应单表） | ❌ **不继承**（没有对应实体 `T`） | ❌ 不继承，做纯业务组合 Service | 单独建 `SearchMapper` + `SearchMapper.xml` |

```java
// 1. 对应单表但也要写 XML：继承 BaseMapper 与自定义 XML 完全共存
@Mapper
public interface SearchHistoryMapper extends BaseMapper<SearchHistory> {
    List<String> selectHotKeywords(@Param("limit") int limit); // 写在 SearchHistoryMapper.xml
}

// 2. 跨多表 Service：不强行继承 ServiceImpl，直接注入所需的多个 Mapper
@Service
@RequiredArgsConstructor
public class SearchServiceImpl implements SearchService {
    private final SearchMapper searchMapper;       // 独立跨表 XML，不继承 BaseMapper
    private final UserMapper userMapper;           // 对应 tb_user -> extends BaseMapper<User>
    private final FollowMapper followMapper;       // 对应 tb_follow -> extends BaseMapper<Follow>
    private final BlockMapper blockMapper;         // 对应 tb_block -> extends BaseMapper<Block>
}
```

## XML 高频标签与语法速查

| 标签 / 语法 | 作用 | 写法与避坑 |
| :--- | :--- | :--- |
| `<mapper namespace="...">` | 绑定 Mapper 接口全限定名 | 方法名严格对应 `<select/update/insert id="...">` |
| `resultType` | 指定行映射类（开启下划线转驼峰直接用） | 单列写 `java.lang.Long`，多列写 `com.xxx.SearchNoteRow` |
| `#{p.field}` | 预编译 `?` 占位符，**防 SQL 注入** | 多参接口必须加 `@Param("p")` |
| `${col}` | 原样字符串拼接，**有注入风险** | 仅限白名单校验后的动态表名/列名 |
| `<sql id="x">` + `<include refid="x"/>` | 抽取复用公共条件（如可见性、拉黑过滤） | 含 `OR` 时外层务必包 `AND ( ... )` |
| `<if test="p.me != null">` | 可叠加条件判断 | 多条 `<if>` 可同时生效 |
| `<choose>` / `<when>` / `<otherwise>` | 互斥单选（类似 `if / else if / else`） | 全文检索 vs `LIKE` 分支 |
| `<foreach>` | 拼接 `IN (...)` 集合（**仅负责拼 SQL 字符串，不是循环执行 SQL**） | JDBC 一个 `?` 只能绑一个值，故须展开为 `(?, ?)`；Java 层须先判空，防生成 `IN ()` 报语法错 |
| `&lt;` / `&gt;` / `&lt;=` | XML 内小于/大于转义 | 直接写 `<` 会破坏 XML 标签解析 |

## 手写 XML 时 MP 注解失效清单

| MP 机制 | 手写 XML 是否生效 | 处理方式 |
| :--- | :--- | :--- |
| `@TableName` / `@TableField` / `@TableId` | ❌ 不生效 | SQL 里手写表名、列名和 `AS` 别名 |
| `@TableLogic`（逻辑删除） | ❌ **不生效** | `WHERE` 里**必须显式手写 `AND deleted = 0`** |
| `@Version` 自动拼条件 | ❌ 不生效 | 自行写 `WHERE version = #{version}` |
| 分页插件 / 乐观锁拦截器 | ✅ 生效 | 拦截器作用于执行期 |

## 常用 XML 模板

```xml
<mapper namespace="com.community.web.v1.search.mapper.SearchMapper">

    <!-- 1. 公共可见性 + 双向拉黑片段（手写 deleted = 0） -->
    <sql id="noteVisibility">
        n.status = 1 AND n.deleted = 0 AND u.status = 1 AND u.deleted = 0
        AND (
            n.visibility = 0
            <if test="p.me != null">
                OR n.author_id = #{p.me}
            </if>
        )
    </sql>

    <!-- 2. 动态检索 + 复合游标分页 -->
    <select id="searchNotesLatest" resultType="com.community.web.v1.search.row.SearchNoteRow">
        SELECT n.id, n.title, n.create_time
        FROM tb_note n JOIN tb_user u ON u.id = n.author_id
        WHERE <include refid="noteVisibility"/>
        <choose>
            <when test="p.fulltext">
                AND MATCH(n.title, n.content) AGAINST(#{p.keyword} IN NATURAL LANGUAGE MODE)
            </when>
            <otherwise>
                AND (n.title LIKE #{p.keywordLike} ESCAPE '!' OR n.content LIKE #{p.keywordLike} ESCAPE '!')
            </otherwise>
        </choose>
        <if test="p.cursorTime != null">
            AND (n.create_time &lt; #{p.cursorTime} OR (n.create_time = #{p.cursorTime} AND n.id &lt; #{p.cursorId}))
        </if>
        ORDER BY n.create_time DESC, n.id DESC
        LIMIT #{p.limit}
    </select>

    <!-- 3. foreach 批量 IN 查询 -->
    <select id="selectLikedNoteIds" resultType="java.lang.Long">
        SELECT note_id FROM tb_note_like
        WHERE user_id = #{userId} AND note_id IN
        <foreach collection="noteIds" item="id" open="(" separator="," close=")">
            #{id}
        </foreach>
    </select>

    <!-- 4. 逻辑删除（锁未删状态防重复删） -->
    <update id="logicDelete">
        UPDATE tb_note
        SET deleted = 1, status = 2, delete_time = #{deleteTime}, update_time = update_time
        WHERE id = #{noteId} AND deleted = 0
    </update>

</mapper>
```

## 经典难点：相关子查询（MySQL 5.7 分组取前 N 条）

MySQL 5.7 不支持 `ROW_NUMBER() OVER (...)` 窗口函数，查「一批主评论各自最早的前 `limit` 条预览回复」常会见到这种写法：

```xml
<select id="selectPreviewReplies" resultType="com.community.web.v1.note.domain.NoteComment">
    SELECT c.* FROM tb_note_comment c
    WHERE c.deleted = 0 AND c.root_id IN
    <foreach collection="rootIds" item="rootId" open="(" separator="," close=")">
        #{rootId}
    </foreach>
    AND (SELECT COUNT(*) FROM tb_note_comment c2
         WHERE c2.root_id = c.root_id AND c2.deleted = 0
           AND c2.id &lt;= c.id) &lt;= #{limit}
    ORDER BY c.root_id, c.id
</select>
```

### 拆解两个最容易混淆的点

1. **`<foreach>` 不循环跑 SQL**：它只在发给 MySQL 前拼出一条静态 SQL `AND c.root_id IN (?, ?)`。
2. **为什么里层会逐行重复算**：里层 `WHERE` 引用了外层当前行字段 `c.root_id` 和 `c.id`，这叫**相关子查询（`DEPENDENT SUBQUERY`）**。MySQL 逻辑上必须**逐行**拿外层 `c` 代入里层，数“同组 `root_id` 下比自己 `id` 小或相等的有效行有几条”（即算自己在组内排第几），等价于双层 `for` 循环。
   *(注意：`<= #{limit}` 里的 `limit` 只是普通整数参数名，不是 SQL 分页关键字 `LIMIT`。)*

### 3 行数据手工演练（入参 `rootIds=[100, 200]`，`limit=1`）

| 外层行 `c` (`id, root_id, content`) | 代入子查询数同组 `c2.id <= c.id` | `COUNT(*)`（组内排名） | 是否 `<= 1` |
| :--- | :--- | :-: | :-: |
| `1, 100, 沙发` | `{id=1}` | 1 | ✅ 保留 |
| `2, 100, 板凳` | `{id=1, id=2}` | 2 | ❌ 踢掉 |
| `3, 200, 另一条的沙发` | `{id=3}`（跨组不计入） | 1 | ✅ 保留 |

> **性能提醒**：外层命中行数很大时，相关子查询会被反复 `loop` 执行；若升级至 **MySQL 8.0+**，优先改写为 `ROW_NUMBER() OVER (PARTITION BY root_id ORDER BY id)` 窗口函数。
