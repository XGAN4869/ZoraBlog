# 为什么把资源 ID 放进 `@PathVariable` 而不是 Request Body

把 `noteId` 放进 `form` 技术上可行，拆到 URL 路径主要出于两个原因：

```java
@PostMapping("/comment/{noteId}")
public Result<Long> create(@PathVariable Long noteId, @RequestBody CommentCreateForm form)
```

1. **语义分层清晰**：
   - **URL 路径**：定位**对哪个资源操作**（`POST /comment/10086` 一眼看出是给 `10086` 号笔记发评论）。
   - **Request Body**：承载**提交的业务内容**（`content`、`parentId` 等）。
2. **方便日志、监控与网关治理**：
   - Nginx、网关、链路追踪默认只记 URL，不打印完整 JSON Body（体积大且含敏感信息）。
   - 排查「哪篇笔记被刷评论」或在网关按笔记做限流/鉴权时，直接从 URL 取 `noteId`，无需解析 Body。

| 参数类型 | 放置位置 | 示例 |
| :--- | :--- | :--- |
| 目标资源 ID | `@PathVariable` | `/comment/{noteId}` |
| 筛选 / 分页 | `@RequestParam` | `?page=1&size=20` |
| 业务表单 | `@RequestBody` | `{ "content": "..." }` |
| 鉴权 / 追踪 | `@RequestHeader` | `Authorization` |
