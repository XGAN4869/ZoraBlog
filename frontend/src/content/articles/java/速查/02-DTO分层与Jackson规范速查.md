# DTO 分层与 Jackson 规范速查

## 先分清：JSON vs Jackson（看代码一眼懂）

- **JSON** 是一段文本数据（长这样：`{"title": "你好", "visibility": 1}`）。
- **Jackson** 是 Spring Boot 常用的“翻译官”。处理 JSON 请求和响应时，Spring MVC 的消息转换器会调用它，在 **JSON 文本** 和 **Java 对象** 之间做转换。

**Jackson 是从哪儿来的？**

Jackson 是独立的开源 Java 库，由 FasterXML 社区维护。以 Spring Boot 3 的常规 Maven 项目为例，你在 `pom.xml` 里只写了 `spring-boot-starter-web`，Maven 就会沿着下面这条依赖链把 Jackson 一起下载下来：

`spring-boot-starter-web` → `spring-boot-starter-json` → `jackson-databind`

`jackson-databind` 提供了 `ObjectMapper`，Spring Boot 默认会配置好它。 [它是怎么注册成 Bean 的？](/articles/java-spring-ioc-basics#section-9)

**前端写的 `JSON.parse` 和 `JSON.stringify`，在 Java 里怎么写？**

下面的 `mapper` 就是一个 `ObjectMapper`。按转换方向看，两边做的是同一件事。

```text
读入 JSON 文本 → 对象（反序列化）
前端   JSON.parse(json)
后端   mapper.readValue(json, NotePublishForm.class)

写出对象 → JSON 文本（序列化）
前端   JSON.stringify(vo)
后端   mapper.writeValueAsString(vo)
```

为什么 Java 多传了一个 `NotePublishForm.class`？同一段 `{"title":"第一篇笔记"}`，前端解析后得到普通 JS 对象。Java 这边要告诉 Jackson **把这些字段填进哪种对象**。

下面的接口已经用 `@RequestBody NotePublishForm form` 写明了目标类型。Spring MVC 的消息转换器会调用 Jackson 读入请求、写出响应，所以 Controller 里不用手写这两次转换。

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 556 466" style="max-width:556px" role="img" aria-label="发布笔记时 Jackson 如何在请求 JSON、NotePublishForm、NoteVO 和响应 JSON 之间转换">
  <style>
    .jf-flow text { text-anchor: middle; font-size: 16px; font-weight: 600; fill: var(--foreground); }
    .jf-node { fill: var(--accent); stroke: var(--border); }
    .jf-convert { fill: #fff1cb; stroke: #ed9d22; }
    .jf-convert + text { fill: #803f06; }
    .jf-notes { fill: var(--foreground); font-size: 16px; }
    .jf-heading { fill: var(--primary); font-weight: 700; }
    .jf-code { font: 15px Consolas, monospace; }
  </style>
  <g class="jf-flow">
    <path d="M121 42v15m-4-5 4 5 4-5 M121 94v15m-4-5 4 5 4-5 M121 146v15m-4-5 4 5 4-5 M121 198v15m-4-5 4 5 4-5 M121 250v15m-4-5 4 5 4-5 M121 302v15m-4-5 4 5 4-5 M121 354v15m-4-5 4 5 4-5 M121 406v15m-4-5 4 5 4-5" fill="none" stroke="var(--primary)" stroke-width="1.5"/>
    <g transform="translate(8 8)">
      <rect width="226" height="34" rx="10" class="jf-node"/>
      <text x="113" y="23">前端发送 JSON</text>
    </g>
    <g transform="translate(8 60)">
      <rect width="226" height="34" rx="10" class="jf-node"/>
      <text x="113" y="23">Spring MVC 消息转换器</text>
    </g>
    <g transform="translate(8 112)">
      <rect width="226" height="34" rx="10" class="jf-convert"/>
      <text x="113" y="23">Jackson 反序列化</text>
    </g>
    <g transform="translate(8 164)">
      <rect width="226" height="34" rx="10" class="jf-node"/>
      <text x="113" y="23">NotePublishForm 对象</text>
    </g>
    <g transform="translate(8 216)">
      <rect width="226" height="34" rx="10" class="jf-node"/>
      <text x="113" y="23">Controller</text>
    </g>
    <g transform="translate(8 268)">
      <rect width="226" height="34" rx="10" class="jf-node"/>
      <text x="113" y="23">Service 执行业务</text>
    </g>
    <g transform="translate(8 320)">
      <rect width="226" height="34" rx="10" class="jf-node"/>
      <text x="113" y="23">NoteVO 对象</text>
    </g>
    <g transform="translate(8 372)">
      <rect width="226" height="34" rx="10" class="jf-convert"/>
      <text x="113" y="23">Jackson 序列化</text>
    </g>
    <g transform="translate(8 424)">
      <rect width="226" height="34" rx="10" class="jf-node"/>
      <text x="113" y="23">前端收到 JSON</text>
    </g>
  </g>
  <g class="jf-notes" transform="translate(258 0)">
    <g fill="var(--secondary)" stroke="var(--border)">
      <rect y="8" width="290" height="190" rx="12"/>
      <rect y="216" width="290" height="86" rx="12"/>
      <rect y="320" width="290" height="138" rx="12"/>
    </g>
    <text x="18" y="41" class="jf-heading">01　读取请求</text>
    <text x="18" y="69" class="jf-code">POST /note</text>
    <text x="18" y="94" class="jf-code">{"title":"第一篇笔记"}</text>
    <text x="18" y="124">Jackson 把 JSON 转成 Java 对象</text>
    <text x="18" y="153" class="jf-code">@RequestBody</text>
    <text x="18" y="177" class="jf-code">NotePublishForm form</text>
    <text x="18" y="247" class="jf-heading">02　处理业务</text>
    <text x="18" y="281">Controller 调用 Service 发布笔记</text>
    <text x="18" y="352" class="jf-heading">03　写入响应</text>
    <text x="18" y="386">Controller 返回 NoteVO</text>
    <text x="18" y="410">消息转换器调用 Jackson</text>
    <text x="18" y="434">将对象转成 JSON 发给前端</text>
  </g>
</svg>
```

下面的示例省略了 Service 调用，直接在 Controller 里构造 `NoteVO`，方便对照两次转换。

```java
// 1. 前端发过来的原始 HTTP 请求体（JSON 文本）：
//    { "title": "第一篇笔记", "visibility": 1 }

@RestController
public class NoteController {

    @PostMapping("/note")
    public NoteVO publish(@RequestBody NotePublishForm form) {
        // ↑ 进来时：Jackson 自动把上面的 JSON 文本拆开，塞进 Java 对象 form 里（反序列化）
        //   此时 form.getTitle() == "第一篇笔记"，form.getVisibility() == 1

        NoteVO vo = new NoteVO();
        vo.setNoteId(1001L);
        vo.setTitle(form.getTitle());
        return vo;
        // ↑ 出去时：Jackson 自动调 vo.getNoteId()、vo.getTitle()，把对象拼成下面的 JSON 发给前端（序列化）
    }
}

// 2. 前端最终收到的响应（JSON 文本）：
//    { "noteId": 1001, "title": "第一篇笔记" }
```

```properties
# application.properties 里这些配置，就是在指挥上面的 Jackson 怎么翻译：
spring.jackson.date-format=yyyy-MM-dd HH:mm:ss       # 时间字段转成什么格式的字符串
spring.jackson.time-zone=GMT+8                       # 按东八区时间转换
spring.jackson.default-property-inclusion=non_null   # 如果 vo.getTitle() 是 null，转 JSON 时直接不输出这个字段
```

> **同行对比**：Java 里干同一件事的工具库还有 **Fastjson**（阿里）、**Gson**（Google）。Spring Boot 默认用 Jackson，注解名分别是 `@JsonIgnore` / `@JsonProperty` / `@JsonFormat`。

## 各层对象流转全景

```mermaid
flowchart LR
    FE["前端请求"] -->|"Form / Query"| CTL["Controller"]
    CTL --> SVC["Service"]
    SVC -->|"Param"| MAP["Mapper"]
    MAP -->|"单表 1:1"| ENT["Entity (DO)"]
    MAP -->|"多表 / 计算列"| ROW["Row"]
    ENT --> ASM["Service 组装 VO"]
    ROW --> ASM
    ASM -->|"Jackson JSON"| OUT["VO 返回前端"]
```

## 各层对象命名速查表

| 后缀 | 所属层 / 流向 | 用途 | 关键边界 |
| :--- | :--- | :--- | :--- |
| `Form` / `Request` | 前端 → Controller | 接 `@RequestBody` JSON 写入参数 | 带校验注解（`@NotBlank` / `@Size`） |
| `Query` | 前端 → Controller | 接 URL 查询参数（多条件替代长串 `@RequestParam`） | 读操作入参 |
| `Param` | Service → Mapper | 拍平后的内部查询参数（前端参 + 计算值 + 权限） | SQL 不用就不放；第一页游标空，须显式传 `sort` |
| `Entity` (`DO`) | Mapper ↔ 单表 | 与数据库单表 1:1 映射，带 `@TableName` | **严禁直接返回前端** |
| `Row` | XML → Service | 多表 JOIN / 部分列 / 计算列（如 `hotScore`）结果行 | 与 `Entity` 是平行关系，**不要叫 `RowVO`** |
| `VO` | Controller → 前端 | 接口最终响应结构（嵌套、脱敏、个人态） | 局部子结构用静态内部类，多处复用拆独立文件 |

## 校验与 Jackson 常用注解速查

| 注解 | 作用 | 示例 |
| :--- | :--- | :--- |
| `@Data` | Lombok 生成 getter/setter，**Jackson 靠 getter 读字段** | 标在 Form / Query / VO / Row / Entity 上 |
| `@NotNull` / `@NotBlank` | 判非空（对象用 `@NotNull`，非空白字符串用 `@NotBlank`） | `@NotBlank(message = "标题不能为空")` |
| `@Size` / `@Min` / `@Max` / `@Pattern` | 限制长度、数值范围、正则格式 | `@Size(max = 20)`、`@Min(0)`、`@Max(2)` |
| `@JsonFormat` | 格式化返回给前端的时间字符串 | `@JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss", timezone = "GMT+8")` |
| `@JsonIgnore` | 序列化为 JSON 时忽略该字段（脱敏） | 标在 `password`、内部状态字段上 |
| `@JsonProperty` | 指定 JSON 中的字段名（与 Java 属性名不同时） | `@JsonProperty("user_name")` |
| `@Schema` | SpringDoc 字段说明 | `@Schema(description = "笔记ID")` |

## 阿里 POJO 强制规约速查

| 规则 | 错误写法 | 正确写法 | 踩坑后果 |
| :--- | :--- | :--- | :--- |
| **全部用包装类型** | `private int count;` | `private Integer count;` | `SUM`/`LEFT JOIN` 返回 `NULL` 时自动拆箱抛 NPE；无法区分 `0` 与未赋值 |
| **布尔禁 `is` 前缀** | `private boolean isFollow;` | `private Boolean followed;` | Lombok 生成 `isFollow()`，Jackson 吞掉 `is` 变成 `"follow"` |
| **表列带 `is_` 映射** | Java 直接写 `isDeleted` | `deleted` + `@TableField("is_deleted")` | 保持 Java 命名干净且框架绑定一致 |
| **对象拷贝工具** | `Apache BeanUtils.copyProperties` | 手写转换方法 或 MapStruct | 反射慢，字段名/类型细微不一致时静默丢值 |

## 示例代码

```java
@Data
public class NotePublishForm {
    @NotBlank(message = "标题不能为空")
    @Size(max = 50)
    private String title;

    @NotNull
    @Min(0)
    @Max(2)
    private Integer visibility;
}
```

```java
@Data
public class SearchNoteVO {
    @Schema(description = "笔记 ID")
    private Long noteId;

    private String title;
    private Boolean liked;

    @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss", timezone = "GMT+8")
    private LocalDateTime createTime;

    /** 仅当前 VO 使用的局部结构，放静态内部类 */
    @Data
    public static class HighlightVO {
        private String text;
        private Boolean highlight;
    }
}
```
