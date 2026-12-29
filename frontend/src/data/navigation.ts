import { articles, type Article, type ArticleTrack } from "@/data/articles";

export const TRACK_ORDER: ArticleTrack[] = ["写代码速查", "面试必看"];

export const articleModules = [
  { id: "backend", label: "后端", categories: ["Java", "Go"] },
  { id: "frontend", label: "前端", categories: ["TypeScript", "JavaScript", "Vue", "React", "CSS", "浏览器"] },
  { id: "engineering", label: "工程", categories: ["工程实践"] },
  { id: "journal", label: "手记", categories: ["手记"] },
];

// The same order drives the catalogue, menus, sidebar and article pagination.
// Tracks remain independent metadata so a topic can mix references and explanations.
const javaTopics = [
  {
    label: "Java 基础",
    intro: "先选集合，再看 HashMap 怎样查找键。",
    slugs: ["java-collection-stream-cheatsheet", "java-interview-basics-ds"],
  },
  {
    label: "设计模式",
    intro: "从对象怎么创建、怎样组合、如何协作，读懂代码里的设计选择。",
    slugs: ["java-design-patterns", "java-static-factory-orderitem"],
  },
  {
    label: "Spring 核心",
    intro: "先用 IoC 理解对象谁来造，再用 AOP 看懂代理外衣如何让事务和切面生效。",
    slugs: [
      "java-spring-ioc-basics",
      "java-interview-spring-aop",
    ],
  },
  {
    label: "Spring Boot 开发",
    intro: "日常写业务最常用的四块：接口分层、DTO 序列化、声明式事务与定时任务。",
    slugs: [
      "java-controller-service-cheatsheet",
      "java-dto-jackson-cheatsheet",
      "java-spring-tx-cheatsheet",
      "java-spring-task-scheduling",
    ],
  },
  {
    label: "MyBatis",
    intro: "先写单表查询，再处理动态 SQL 和空值。",
    slugs: ["java-mp-api-cheatsheet", "java-mybatis-xml-cheatsheet", "java-interview-mp-null-mechanics"],
  },
  {
    label: "MySQL",
    intro: "从 SQL 和表结构开始，读懂索引与执行计划，再看并发写入时谁会等待。",
    slugs: ["java-interview-sql-ddl-dml", "java-mysql-sql-cheatsheet",
      "java-mysql-constraint-idempotency-cheatsheet", "java-db-null-defaults", "java-interview-mysql-index",
      "java-interview-mysql-join-driving-table",
      "java-mysql-lock-cheatsheet", "java-interview-innodb-locks"],
  },
  {
    label: "搜索与 Redis 实战",
    intro: "把排序、分页和缓存用到用户搜索与首页推荐中。",
    slugs: ["java-redis-search-cheatsheet", "java-interview-architecture-tradeoffs"],
  },
  {
    label: "工程化",
    intro: "围绕接口设计规范、日志排查与网关治理，记下后端项目里为什么这样拆。",
    slugs: ["java-engineering-restful-path-vs-body"],
  },
];

export type ArticleGroup = { label: string; intro?: string; articles: Article[] };

export function categoryArticles(category: string) {
  return articles.filter((article) => article.category === category);
}

export function categoryGroups(category: string): ArticleGroup[] {
  const items = categoryArticles(category);
  if (category !== "Java") {
    const groups: ArticleGroup[] = TRACK_ORDER.map((label) => ({
      label, articles: items.filter((article) => article.track === label),
    })).filter((group) => group.articles.length);
    const rest = items.filter((item) => !item.track);
    if (groups.length && rest.length) groups.push({ label: "其他文章", articles: rest });
    return groups;
  }
  const remaining = new Map(items.map((item) => [item.slug, item]));
  const groups: ArticleGroup[] = javaTopics.map(({ label, intro, slugs }) => ({
    label, intro,
    articles: slugs.flatMap((slug) => {
      const article = remaining.get(slug);
      remaining.delete(slug);
      return article ? [article] : [];
    }),
  }));
  if (remaining.size) groups.push({ label: "其他 Java 文章", articles: [...remaining.values()] });
  return groups.filter((group) => group.articles.length);
}

export const readingModules = articleModules;
export const readingArticles = readingModules.flatMap((module) =>
  module.categories.flatMap((category) => {
    const groups = categoryGroups(category);
    return groups.length ? groups.flatMap((group) => group.articles) : categoryArticles(category);
  }),
);

export function topicOf(article: Article) {
  if (article.category !== "Java") return article.category;
  return categoryGroups("Java").find((group) => group.articles.includes(article))?.label ?? article.category;
}
