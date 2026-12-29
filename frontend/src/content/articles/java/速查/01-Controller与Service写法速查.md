# Controller 与 Service 写法速查

## 五步写码顺序

| 步骤 | 做什么 | 产出文件 |
| :--- | :--- | :--- |
| 1. 契约先行 | 定入参、出参、接口签名与路由壳子 | `Form` / `Query`、`VO`、`Service`、`Controller` |
| 2. 注释骨架 | 在 `ServiceImpl` 按步骤写纯注释，拍板走 MP 还是 XML | `ServiceImpl` |
| 3. 数据层落地 | 先写通 SQL，再反推 `Param` 字段与 `Row` 字段 | `Param`、`Row`、`Mapper.java`、`Mapper.xml` |
| 4. 自顶向下填肉 | 顺注释写主干（子逻辑先调 `private` 占位），再补实现 | `ServiceImpl` |
| 5. 联调边界 | 查游客白名单，测空结果、末页游标、权限/拉黑、非法入参 | `WebMvcConfig` / 接口测试 |

## 常用注解按归属速查

> 写一个接口会同时用到 5 类注解，只有前两行负责把类放进 Spring IoC 容器，其余分别管路由、接参、生成代码、校验和文档。

| 归属 | 注解 | 作用 | 常用写法 |
| :--- | :--- | :--- | :--- |
| **Spring IoC** | `@Service` | 把业务实现类注册成容器 Bean | 标在 `XxxServiceImpl` 类上 |
| **Spring IoC + MVC** | `@RestController` | 注册接口 Bean（`@Controller`）+ 返回值转 JSON（`@ResponseBody`） | 标在 `XxxController` 类上 |
| **Spring MVC（路由）** | `@RequestMapping` | 类级别公共路由前缀 | `@RequestMapping("/api/note")` |
| **Spring MVC（路由）** | `@GetMapping` / `@PostMapping` / `@PutMapping` / `@DeleteMapping` | 对齐 HTTP 动词（查 / 增 / 改 / 删） | `@GetMapping("/{id}")` |
| **Spring MVC（接参）** | `@PathVariable` | 取 URL 路径变量 | `detail(@PathVariable Long id)` |
| **Spring MVC（接参）** | `@RequestBody` | 接 JSON 请求体反序列化为对象 | `create(@RequestBody @Valid NotePublishForm form)` |
| **Spring MVC（接参）** | `@RequestParam` | 取 URL 少量查询参数 | `@RequestParam(defaultValue = "20") Integer size` |
| **Spring MVC（接参）** | `@ModelAttribute` | 接 URL 多个查询参数封装成 `Query` | `search(@Valid @ModelAttribute SearchQuery query)` |
| **Lombok（编译期）** | `@RequiredArgsConstructor` | 为 `final` 字段生成构造方法，供 Spring 做构造器注入 | 标在类上，替代字段 `@Autowired` |
| **参数校验** | `@Valid` | 触发入参对象上的 `@NotBlank` / `@Size` 等校验 | 配合 `@RequestBody` 或 `@ModelAttribute` |
| **接口文档** | `@Tag` / `@Operation` | SpringDoc（OpenAPI）接口分组与方法说明，不影响运行 | `@Tag(name = "笔记")` / `@Operation(summary = "详情")` |

## Service 返回契约速查

| 业务需求 | Service 返回值 | Controller 返回值 |
| :--- | :--- | :--- |
| 返回结构化数据 | `XxxVO` / `List<XxxVO>` | `Result.success(vo)` |
| 只返回新建主键 | `Long`（或简单 `XxxVO`） | `Result.success(new NotePublishVO(id))` |
| 无业务数据返回（改/删） | `void` | `Result.success()`（类型为 `Result<Void>`） |

## 可直接复制的模板

```java
@Tag(name = "笔记")
@RestController
@RequestMapping("/api/note")
@RequiredArgsConstructor
public class NoteController {
    private final NoteService noteService;

    @GetMapping("/{id}")
    public Result<NoteDetailVO> detail(@PathVariable Long id) {
        return Result.success(noteService.detail(id));
    }

    @PostMapping
    public Result<NotePublishVO> publish(@RequestBody @Valid NotePublishForm form) {
        return Result.success(noteService.publish(form));
    }

    @DeleteMapping("/{id}")
    public Result<Void> delete(@PathVariable Long id) {
        noteService.delete(id);
        return Result.success();
    }
}
```

```java
@Service
@RequiredArgsConstructor
public class NoteServiceImpl implements NoteService {
    private final NoteMapper noteMapper;

    @Override
    public NoteDetailVO detail(Long id) {
        // 1. 查实体或 Row
        Note note = noteMapper.selectById(id);
        if (note == null) {
            throw new BusinessException("笔记不存在");
        }
        // 2. 组装 VO（补齐表外字段，不直接返回 Entity）
        return toDetailVO(note);
    }

    private NoteDetailVO toDetailVO(Note note) {
        NoteDetailVO vo = new NoteDetailVO();
        vo.setNoteId(note.getId());
        vo.setTitle(note.getTitle());
        return vo;
    }
}
```
