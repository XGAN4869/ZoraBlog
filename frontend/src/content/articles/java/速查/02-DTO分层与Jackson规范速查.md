# DTO 分层与 Jackson 规范速查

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
