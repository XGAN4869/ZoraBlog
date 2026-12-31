import { articles, type Article } from "./articles";

export const guideTitle = "用户搜索，如何按粉丝数排序？";

// Match the heading instead of freezing its numeric position in Markdown.
function step(slug: string, heading: string, label: string) {
  const article = articles.find((item) => item.slug === slug);
  const index = article?.sections.findIndex((section) => section.heading.includes(heading)) ?? -1;
  const anchor = index < 0 ? "" : `#section-${index}`;
  return { slug, label, href: `/articles/${slug}${anchor}` };
}

export const searchGuide = [
  step("java-interview-architecture-tradeoffs", "反范式冗余计数", "为什么单独存粉丝数？"),
  step("java-mysql-sql-cheatsheet", "常用迁移与回填", "老用户的粉丝数怎么补？"),
  step("java-interview-mysql-index", "联合索引设计", "排序用什么索引？"),
  step("java-redis-search-cheatsheet", "复合游标分页", "粉丝数相同，怎么翻页？"),
  step("java-spring-tx-cheatsheet", "常用代码模板", "取关和减计数怎样一起回滚？"),
  step("java-mysql-lock-cheatsheet", "点赞 / 收藏 / 关注与取消", "重复关注会多算一次吗？"),
];

// Link by shared problems across topics, independently of Previous / Next.
const connections = [
  ["java-controller-service-cheatsheet", "java-mp-api-cheatsheet", "java-spring-tx-cheatsheet"],
  ["java-mp-api-cheatsheet", "java-static-factory-orderitem", "java-collection-stream-cheatsheet"],
  ["java-dto-jackson-cheatsheet", "java-collection-stream-cheatsheet", "java-interview-mp-null-mechanics"],
  ["java-spring-ioc-basics", "java-interview-spring-aop", "java-spring-tx-cheatsheet"],
  ["java-engineering-springboot-config", "java-spring-ioc-basics", "java-dto-jackson-cheatsheet", "java-mysql-constraint-idempotency-cheatsheet"],
  ["java-engineering-restful-path-vs-body", "java-controller-service-cheatsheet", "java-dto-jackson-cheatsheet"],
  ["java-spring-task-scheduling", "java-spring-tx-cheatsheet", "java-spring-ioc-basics"],
  ["java-mybatis-xml-cheatsheet", "java-redis-search-cheatsheet", "java-mysql-sql-cheatsheet"],
  ["java-interview-sql-ddl-dml", "java-mysql-constraint-idempotency-cheatsheet", "java-interview-mysql-index"],
  ["java-spring-tx-cheatsheet", "java-interview-innodb-locks", "java-mysql-lock-cheatsheet", "java-mysql-constraint-idempotency-cheatsheet"],
  ["java-interview-architecture-tradeoffs", "java-interview-mysql-index", "java-mysql-sql-cheatsheet"],
  ["java-redis-search-cheatsheet", "java-mp-api-cheatsheet", "java-interview-architecture-tradeoffs"],
  ["java-oop-is-a-vs-has-a", "java-spring-ioc-basics", "java-interview-basics-ds"],
  ["java-interview-basics-ds", "java-interview-mysql-index", "java-collection-stream-cheatsheet"],
  ["vue-rendering-cheatsheet", "browser-process-eventloop-cheatsheet", "js-promise-oop-cheatsheet"],
  ["vue-composable-state", "vue3-api-router-ssr-cheatsheet", "engineering-vue3-ts-setup"],
  ["css-design-tokens", "ui-components-theme", "react-component-boundaries"],
  ["frontend-project-structure", "engineering-vue3-ts-setup", "react-component-boundaries"],
  ["js-promise-oop-cheatsheet", "js-sse-abort-cheatsheet", "browser-process-eventloop-cheatsheet"],
  ["js-core-array-object-cheatsheet", "browser-v8-debug-cheatsheet", "ts-class-generics-gotchas-cheatsheet"],
  ["typescript-discriminated-unions", "ts-types-utilities-cheatsheet", "react-component-boundaries"],
  ["go-syntax", "go-architecture-jwt", "java-controller-service-cheatsheet"],
  ["go-gin-cheatsheet", "java-dto-jackson-cheatsheet", "java-controller-service-cheatsheet"],
  ["engineering-vite-env-k8s", "frontend-project-structure", "engineering-vue3-ts-setup"],
  ["java-db-null-defaults", "java-collection-stream-cheatsheet", "java-interview-mp-null-mechanics"],
  ["css-layout-cheatsheet", "ui-components-theme", "css-design-tokens"],
  ["learning-by-writing", "java-collection-stream-cheatsheet", "java-interview-architecture-tradeoffs"],
];

export function relatedArticles(article: Article, guideIndex: number, previous?: Article, next?: Article) {
  const skip = new Set([article.slug, previous?.slug, next?.slug]);
  if (guideIndex >= 0) skip.add(searchGuide[guideIndex + 1]?.slug);
  const matches = connections.filter((group) => group.includes(article.slug)).flat();
  return [...new Set(matches)].flatMap((slug) => {
    const match = articles.find((item) => item.slug === slug);
    return match && !skip.has(slug) ? [match] : [];
  }).slice(0, guideIndex >= 0 ? 1 : 2);
}
