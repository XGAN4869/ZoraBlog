import type { Article, ArticleTrack } from "./articles";
import { markdownDocument } from "../lib/markdown";

const content = import.meta.glob<string>("../content/articles/**/*.md", { eager: true, query: "?raw", import: "default" });
const downloads = import.meta.glob<string>("../content/articles/**/*.md", { eager: true, query: "?url", import: "default" });

type NoteDefinition = {
  file: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  track?: ArticleTrack;
  source?: string;
  date?: string;
};

const definitions: NoteDefinition[] = [
  { file: "java/基础/01-Java面向对象基础：is-a与has-a.md", slug: "java-oop-is-a-vs-has-a", title: "Java 面向对象基础：is-a 与 has-a", summary: "分清 extends/implements（is-a，支持父类型赋值）与成员变量组合（has-a），结合 Spring DI、AOP 代理与集合写法串联记忆。", category: "Java", track: "面试必看", date: "2026.12.30" },
  { file: "java/设计模式/00-设计模式目录.md", slug: "java-design-patterns", title: "设计模式目录，先看你想改什么", summary: "按创建型、结构型和行为型，从业务问题找到合适的模式。", category: "Java", track: "写代码速查", date: "2026.12.24" },
  { file: "java/设计模式/创建型/常用创建技巧/静态工厂方法/01-OrderItem.md", slug: "java-static-factory-orderitem", title: "静态工厂方法：把 new 封装起来", summary: "用对比图和 OrderItem.desc / PayProcessor 实例讲清静态工厂方法如何封装 new、统一修改、降耦合与语义化命名。", category: "Java", track: "写代码速查", date: "2026.12.24" },
  // 后端 -> Java -> Spring 核心 & 定时任务
  { file: "java/Spring/01-Spring-IoC扫盲：从手写new到Bean与ApplicationContext.md", slug: "java-spring-ioc-basics", title: "Spring IoC 与 Bean 核心机制", summary: "从手写 new 痛点出发，结合启动代码打通 IoC、DI、Bean、BeanFactory 与 ApplicationContext，澄清 IoC 与定时任务的关系及避坑。", category: "Java", track: "面试必看", date: "2026.12.29" },
  { file: "java/Spring/02-SpringTask定时任务与事务拆解实战.md", slug: "java-spring-task-scheduling", title: "SpringTask 定时任务速查", summary: "破除 @Select 定时误区，总结 cron/fixedRate/fixedDelay 选型、项目 5 个定时任务与分批防死循环模板。", category: "Java", track: "写代码速查", date: "2026.12.29" },
  // 后端 -> Java -> 工程化
  { file: "java/工程化/01-RESTful接口参数放置与工程考量.md", slug: "java-engineering-restful-path-vs-body", title: "RESTful 接口参数设计：为什么把资源 ID 放到 @PathVariable", summary: "以 POST /comment/{noteId} 为例，从 RESTful 语义分层以及 Nginx 日志排查、监控与网关限流/拦截的工程便利性，讲清路径参数与请求体的职责边界。", category: "Java", track: "写代码速查", date: "2026.12.28" },
  { file: "java/工程化/02-SpringBoot项目配置全景速查.md", slug: "java-engineering-springboot-config", title: "Spring Boot 项目配置全景速查", summary: "厘清 pom.xml、application.properties/yml、多环境 Profile、Flyway 与 MyBatis 配置分工，梳理 7 大高频配置板块、@Value/@ConfigurationProperties 读取方式与 4 条避坑红线。", category: "Java", track: "写代码速查", date: "2026.12.31" },
  // 后端 -> Java -> 写代码速查（13 篇）
  { file: "java/速查/01-Controller与Service写法速查.md", slug: "java-controller-service-cheatsheet", title: "Controller 与 Service 写法速查", summary: "五步开发顺序、Controller 常用注解、Service 返回契约与最小可抄模板。", category: "Java", track: "写代码速查", date: "2026.12.21" },
  { file: "java/速查/02-DTO分层与Jackson规范速查.md", slug: "java-dto-jackson-cheatsheet", title: "DTO 分层与 Jackson 规范速查", summary: "JSON 与 Jackson 定义区分、Form/Query/Param/Entity/Row/VO 命名表、校验与 Jackson 注解、阿里 POJO 强制规约。", category: "Java", track: "写代码速查", date: "2026.12.21" },
  { file: "java/速查/03-Java集合Stream与多态速查.md", slug: "java-collection-stream-cheatsheet", title: "Java 集合、Stream 与多态速查", summary: "java.base 集合继承实现关系图、List/Set/Queue/Map 选型结论、多态写法、高频 API 避坑与 Stream 速查。", category: "Java", track: "写代码速查", date: "2026.12.25" },
  { file: "java/速查/04-MyBatis-Plus常用API速查.md", slug: "java-mp-api-cheatsheet", title: "MyBatis-Plus 常用 API 速查", summary: "Wrapper 全家桶选型、Entity 注解、BaseMapper 返回值、LambdaUpdateWrapper 与 IService 链式模板。", category: "Java", track: "写代码速查", date: "2026.12.21" },
  { file: "java/速查/05-MyBatis-XML标签与动态SQL速查.md", slug: "java-mybatis-xml-cheatsheet", title: "MyBatis XML 标签与动态 SQL 速查", summary: "MP vs XML 选型、XML 高频标签、手写 XML 时 MP 注解失效清单与完整模板。", category: "Java", track: "写代码速查", date: "2026.12.21" },
  { file: "java/速查/12-MyBatis-Plus机制与避坑速查.md", slug: "java-interview-mp-null-mechanics", title: "MyBatis-Plus 机制与避坑速查", summary: "null 的 5 种含义、update(null, wrapper) 跳过自动填充、:: 反推列名、手写 XML 注解失效与两大线上避坑。", category: "Java", track: "写代码速查", date: "2026.12.25" },
  { file: "java/速查/06-MySQL常用语句函数与迁移速查.md", slug: "java-mysql-sql-cheatsheet", title: "MySQL 常用语句、函数与迁移速查", summary: "DDL/DML/DQL 速查与 DELETE/TRUNCATE/DROP 对照、SQL 执行顺序、高频函数与 ALTER 改表回填模板。", category: "Java", track: "写代码速查", date: "2026.12.22" },
  { file: "java/速查/07-MySQL建表约束索引与防重幂等速查.md", slug: "java-mysql-constraint-idempotency-cheatsheet", title: "MySQL 建表约束、索引与防重幂等速查", summary: "建表约束关键字、联合索引与 EXPLAIN 速查、UNIQUE KEY + INSERT IGNORE 幂等模板。", category: "Java", track: "写代码速查", date: "2026.12.21" },
  { file: "java/速查/13-后端字段Null与默认值设计规约.md", slug: "java-db-null-defaults", title: "后端字段 Null 与默认值设计规约", summary: "哪些列必须 NOT NULL DEFAULT 0/''，哪些列必须保留 NULL（未发生时间与可选 UNIQUE 列），附写库防冲突与 Stream 防 NPE 规约。", category: "Java", track: "写代码速查", date: "2026.12.25" },
  { file: "java/速查/08-Spring事务写法速查.md", slug: "java-spring-tx-cheatsheet", title: "Spring 事务写法速查", summary: "@Transactional 参数与失效坑速查、autocommit 对照及多表/FOR UPDATE 事务模板。", category: "Java", track: "写代码速查", date: "2026.12.21" },
  { file: "java/速查/09-MySQL锁并发选型速查.md", slug: "java-mysql-lock-cheatsheet", title: "MySQL 锁并发选型速查", summary: "SQL 加锁与防幻读分工、6 大并发场景选型表（抢券/限频/点赞取消/草稿/转账）与完整可抄模板及避坑反例。", category: "Java", track: "写代码速查", date: "2026.12.22" },
  { file: "java/速查/10-Redis场景与游标分页检索速查.md", slug: "java-redis-search-cheatsheet", title: "Redis 场景与游标分页检索速查", summary: "Redis 适用与禁区速查、XML/MP 复合游标分页、FULLTEXT vs LIKE 与 emoji 高亮模板。", category: "Java", track: "写代码速查", date: "2026.12.21" },

  // 后端 -> Java -> 面试必看（7 篇）
  { file: "java/面试/01-Java基础集合与HashMap底层必看.md", slug: "java-interview-basics-ds", title: "Java 基础、集合与 HashMap 底层必看", summary: "向上转型多态、后端集合选型，以及 HashMap 2 的幂容量与扰动运算底层原理。", category: "Java", track: "面试必看", date: "2026.12.21" },
  { file: "java/面试/02-MySQL索引联合索引与读写权衡.md", slug: "java-interview-mysql-index", title: "MySQL B+ 树索引、联合索引与读写权衡", summary: "聚簇/二级索引与回表、联合索引反推铁律、tb_note 5 套索引拆解与大 V 热点写边界。", category: "Java", track: "面试必看", date: "2026.12.21" },
  { file: "java/面试/03-InnoDB锁机制Next-Key与死锁原理.md", slug: "java-interview-innodb-locks", title: "InnoDB 锁机制、间隙锁与死锁原理必看", summary: "格子（记录锁）与空隙（间隙锁）本质区别、age > 20 幻读场景、MySQL 自动防幻读分工、Next-Key 退化与 FOR UPDATE 死锁原理。", category: "Java", track: "面试必看", date: "2026.12.22" },
  { file: "java/面试/04-后端高频架构权衡与Redis瀑布流.md", slug: "java-interview-architecture-tradeoffs", title: "后端高频架构权衡：搜索分层、冗余计数与 Redis 瀑布流", summary: "跨表排序分页反推、fans_count 反范式权衡、Redis 多版本快照瀑布流与三种版本锚点母题。", category: "Java", track: "面试必看", date: "2026.12.21" },
  { file: "java/面试/06-SQL分类DDL与DML及数据库基础必看.md", slug: "java-interview-sql-ddl-dml", title: "SQL 分类（DDL/DML）与数据库基础必看", summary: "DDL/DML/DQL 本质边界、DELETE/TRUNCATE/DROP 深度对比、ALTER 存量行影响与全栈四大数据库底座。", category: "Java", track: "面试必看", date: "2026.12.22" },
  { file: "java/面试/07-Spring-IoC与AOP动态代理必看.md", slug: "java-interview-spring-aop", title: "Spring AOP 扫盲：动态代理与切面核心", summary: "横切关注点、3 个核心术语、JDK vs CGLIB 动态代理、失效根因与最简 @Around 切面模板。", category: "Java", track: "面试必看", date: "2026.12.29" },
  { file: "java/面试/08-MySQL-JOIN小表驱动大表原理.md", slug: "java-interview-mysql-join-driving-table", title: "MySQL JOIN 为什么小表驱动大表：驱动表与外层循环成本", summary: "用 Java 嵌套循环讲清驱动表与外层遍历次数少的核心原因、为什么大小要看 WHERE 过滤后的候选数据量，以及 LEFT JOIN 按业务语义选左右表的原则。", category: "Java", track: "面试必看", date: "2026.12.25" },

  // 后端 -> Go -> 写代码速查 / 面试必看（3 篇）
  { file: "go/01-Go语法与Interface速查.md", slug: "go-syntax", title: "Go 语法、接口与并发速查", summary: "导出规则、new 与 make、Struct/Map 构造函数、Interface 断言与 sync.RWMutex 并发模板。", category: "Go", track: "写代码速查", date: "2026.12.21" },
  { file: "go/02-Gin路由绑定与中间件速查.md", slug: "go-gin-cheatsheet", title: "Gin 路由、传参绑定与中间件速查", summary: "Gin 10 种传参方式速查表、主流 Go 路由框架对照、ShouldBindJSON 与洋葱中间件模板。", category: "Go", track: "写代码速查", date: "2026.12.21" },
  { file: "go/03-Go三层架构配置与JWT认证速查.md", slug: "go-architecture-jwt", title: "Go 三层架构、配置与 JWT 认证速查", summary: "Handler/Service/Repository 三层职责、集中式 config.go 规范、主流认证方式与 JWT 模板。", category: "Go", track: "面试必看", date: "2026.12.21" },

  // 前端 -> TypeScript / JavaScript / Vue / CSS / 浏览器 -> 写代码速查 & 面试必看（10 篇）
  { file: "frontend/ts/01-TS类型系统接口与工具类型速查.md", slug: "ts-types-utilities-cheatsheet", title: "TypeScript 类型系统、接口与工具类型速查", summary: "tsconfig 关键项、unknown/never/object 边界、interface vs type、内置工具类型与 infer 模板。", category: "TypeScript", track: "写代码速查", date: "2026.12.21" },
  { file: "frontend/ts/02-TS函数重载类泛型与易混速查.md", slug: "ts-class-generics-gotchas-cheatsheet", title: "TypeScript 函数重载、类泛型与易混速查", summary: "编译时 vs 运行时产物、函数重载、extends/implements、Symbol/迭代器与 declare module 模板。", category: "TypeScript", track: "面试必看", date: "2026.12.21" },
  { file: "frontend/js/01-JS类型数组对象与原型闭包速查.md", slug: "js-core-array-object-cheatsheet", title: "JS 类型、数组对象与原型闭包速查", summary: "类型判断与宏微任务、数组增删改查全表（含 ES2023）、对象遍历与冻结、手写 new 与防抖模板。", category: "JavaScript", track: "写代码速查", date: "2026.12.21" },
  { file: "frontend/js/03-SSE流式通信与AbortSignal速查.md", slug: "js-sse-abort-cheatsheet", title: "SSE 流式通信与 AbortSignal 速查", summary: "fetch ReadableStream vs axios vs EventSource、SSE 切帧规则与 AbortController 完整模板。", category: "JavaScript", track: "写代码速查", date: "2026.12.21" },
  { file: "frontend/js/02-Promise手撕与OOP组合模式速查.md", slug: "js-promise-oop-cheatsheet", title: "Promise 手撕与 OOP 组合模式速查", summary: "Promise 核心机制与可运行手写源码、extends/implements/Mixin 对比与组合策略模式。", category: "JavaScript", track: "面试必看", date: "2026.12.21" },
  { file: "frontend/vue/01-Vue3常用API生命周期与路由SSR速查.md", slug: "vue3-api-router-ssr-cheatsheet", title: "Vue3 常用 API、生命周期与路由 SSR 速查", summary: "ref/reactive、computed/watch、Pinia/Composables、KeepAlive 清理、hash/history 路由与 SSR 避坑。", category: "Vue", track: "写代码速查", date: "2026.12.21" },
  { file: "frontend/vue/02-Vue3与Vue2渲染机制核心速查.md", slug: "vue-rendering-cheatsheet", title: "Vue3 与 Vue2 渲染机制核心速查", summary: "Vue2 vs Vue3 渲染全维度对照、Vue3 运行时调用链与三大高频认知纠偏。", category: "Vue", track: "面试必看", date: "2026.12.21" },
  { file: "frontend/css/01-CSS常用布局与滚动条速查.md", slug: "css-layout-cheatsheet", title: "CSS 常用布局与滚动条速查", summary: "全屏固定顶栏滚动、居中、防换行、聊天气泡换行与 position 定位参照物速查。", category: "CSS", track: "写代码速查", date: "2026.12.21" },
  { file: "frontend/browser/01-浏览器进程缓存与事件循环速查.md", slug: "browser-process-eventloop-cheatsheet", title: "浏览器进程、缓存与事件循环速查", summary: "Chrome 四大进程、事件循环顺序、四种刷新缓存命中表与 SPA history 路由 Nginx 配置。", category: "浏览器", track: "写代码速查", date: "2026.12.21" },
  { file: "frontend/browser/02-V8执行内存GC与前端排查清单速查.md", slug: "browser-v8-debug-cheatsheet", title: "V8 执行、内存 GC 与前端排查清单速查", summary: "V8 字节码与 JIT 链路、虚拟内存与四大内存泄漏来源、DevTools 排障速查清单。", category: "浏览器", track: "面试必看", date: "2026.12.21" },

  // 工程 -> 工程实践 -> 写代码速查（3 篇）
  { file: "engineering/01-Vue3与TS工程化脚手架速查.md", slug: "engineering-vue3-ts-setup", title: "Vue3 + TS 工程化脚手架速查", summary: "vue-tsc、ESLint/Prettier/Husky/Commitlint 配置、Vite 多微服务代理与 Axios 拦截器模板。", category: "工程实践", track: "写代码速查", date: "2026.12.21" },
  { file: "engineering/02-Vite环境变量与K8s构建注入速查.md", slug: "engineering-vite-env-k8s", title: "Vite 环境变量与 K8s 构建注入速查", summary: ".env 加载优先级、VITE_* 构建期安全红线与 CI 写入 .env.production.local 模板。", category: "工程实践", track: "写代码速查", date: "2026.12.21" },
  { file: "engineering/03-React组件封装与CSS变量主题速查.md", slug: "ui-components-theme", title: "React 组件封装与 CSS 变量主题速查", summary: "主题管理与组件封装边界、CSS 变量到 Tailwind 切换链路与 cva/cn 封装模板。", category: "工程实践", track: "写代码速查", date: "2026.12.21" },
];

export const markdownArticles: Article[] = definitions.map(({ file, ...definition }) => {
  const path = `../content/articles/${file}`;
  const markdown = content[path];
  if (!markdown?.trim()) throw new Error(`Markdown article is missing or empty: ${file}`);
  const document = markdownDocument(markdown, definition.title);
  return {
    ...definition,
    date: definition.date ?? "2026.12.21",
    readTime: document.readTime,
    cover: "notes",
    markdown,
    markdownUrl: downloads[path],
    searchBlocks: document.searchBlocks,
    source: definition.source ?? file,
    sections: document.outline.map((heading) => ({ ...heading, paragraphs: [] })),
  };
});

// Resolve relative Markdown links without changing the original note text.
export function markdownArticleHref(href: string, source?: string, wiki = false): string | undefined {
  if (!source || /^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith("//")) return;
  const [rawPath, hash] = href.split("#", 2);
  if (!wiki && rawPath && !rawPath.toLowerCase().endsWith(".md")) return;
  let path: string;
  try { path = decodeURIComponent(rawPath).replaceAll("\\", "/"); }
  catch { return; }
  const segments: string[] = [];
  const relative = `${source.slice(0, source.lastIndexOf("/"))}/${path}`;
  for (const segment of relative.split("/")) {
    if (segment === "..") segments.pop();
    else if (segment && segment !== ".") segments.push(segment);
  }
  const exact = !path ? markdownArticles.find((article) => article.source === source)
    : markdownArticles.find((article) => article.source === segments.join("/") || article.source?.replace(/\.md$/i, "") === segments.join("/"));
  const basename = path.split("/").at(-1)?.replace(/\.md$/i, "");
  const byName = markdownArticles.filter((article) => article.source?.split("/").at(-1)?.replace(/\.md$/i, "") === basename || article.title === basename);
  const target = exact ?? (byName.length === 1 ? byName[0] : undefined);
  if (!target) return;
  let anchor = "";
  if (hash) {
    let heading: string;
    try { heading = decodeURIComponent(hash); } catch { return; }
    const index = target.sections.findIndex((section) => section.heading === heading || section.heading.toLowerCase().replace(/\s+/g, "-") === heading);
    anchor = index >= 0 ? `#section-${index}` : `#${hash}`;
  }
  return `/articles/${target.slug}${anchor}`;
}

export function markdownAssetHref(href: string, source?: string): string | undefined {
  if (!source || /^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith("//")) return;
  if (href.startsWith("/note-assets/")) return href;
  return undefined;
}
