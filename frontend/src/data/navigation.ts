import { articles, type Article, type ArticleTrack } from "@/data/articles";

export const TRACK_ORDER: ArticleTrack[] = ["写代码速查", "面试必看"];

export const articleModules = [
  {
    id: "backend",
    label: "后端",
    categories: ["Java", "Go"],
  },
  {
    id: "frontend",
    label: "前端",
    categories: ["TypeScript", "JavaScript", "Vue", "React", "CSS", "浏览器"],
  },
  { id: "engineering", label: "工程", categories: ["工程实践"] },
  { id: "journal", label: "手记", categories: ["手记"] },
];

export function categoryArticles(category: string): Article[] {
  return articles.filter((article) => article.category === category);
}

export type TrackGroup = {
  track: ArticleTrack;
  articles: Article[];
};

export function categoryTrackGroups(category: string): TrackGroup[] {
  const items = categoryArticles(category);
  return TRACK_ORDER
    .map((track) => ({ track, articles: items.filter((article) => article.track === track) }))
    .filter((group) => group.articles.length > 0);
}

// Keep explicit module & category order so 后端(Java, Go) leads naturally.
export const readingModules = articleModules;

export const readingArticles = readingModules.flatMap((module) =>
  module.categories.flatMap((category) => {
    const groups = categoryTrackGroups(category);
    if (!groups.length) return categoryArticles(category);
    const groupedSlugs = new Set(groups.flatMap((g) => g.articles.map((a) => a.slug)));
    const rest = categoryArticles(category).filter((a) => !groupedSlugs.has(a.slug));
    return [...groups.flatMap((g) => g.articles), ...rest];
  }),
);
