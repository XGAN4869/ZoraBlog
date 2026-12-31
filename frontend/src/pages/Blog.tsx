import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Route } from "lucide-react";
import { categories } from "@/data/articles";
import { allCatalogClusters, categoryGroups, readingArticles, TRACK_ORDER, type ArticleGroup } from "@/data/navigation";
import { guideTitle, searchGuide } from "@/data/reading";
import "./Blog.css";

export function Blog() {
  const [params] = useSearchParams();
  const category = categories.find((item) => item === params.get("category")) ?? "全部";
  const track = TRACK_ORDER.find((item) => item === params.get("track"));
  const available = readingArticles.filter((item) => category === "全部" || item.category === category);
  const filtered = available.filter((item) => !track || item.track === track);
  const groups: ArticleGroup[] =
    category === "全部"
      ? [
          ...categoryGroups("Java"),
          ...allCatalogClusters.map(({ label, intro, categories: clusterCategories }) => ({
            label,
            intro,
            articles: available.filter((a) => clusterCategories.includes(a.category)),
          })),
        ]
      : category === "Java"
        ? categoryGroups("Java")
        : [{ label: category, articles: available }];
  return (
    <main className="catalog shell">
      <header className="catalog-title">
        <h1>文章目录<span>.</span></h1>
        <span>{filtered.length} 篇</span>
      </header>
      <nav className="catalog-tabs" aria-label="技术分类">
        {categories.map((item) => (
          <Link key={item} to={item === "全部" ? "/articles" : `/articles?category=${encodeURIComponent(item)}`}
            aria-current={item === category ? "page" : undefined}>{item}</Link>
        ))}
      </nav>
      {!track && (category === "全部" || category === "Java") && (
        <section className="study-guide" id="user-search" aria-labelledby="guide-title">
          <div className="guide-label"><Route size={16} /> MySQL 专题导读</div>
          <h2 id="guide-title">{guideTitle}</h2>
          <ol>
            {searchGuide.map((step, i) => (
              <li key={step.slug}>
                <Link to={step.href}><span>0{i + 1}</span>{step.label}<ArrowUpRight size={15} /></Link>
              </li>
            ))}
          </ol>
        </section>
      )}
      {available.some((article) => article.track) && (
        <nav className="catalog-filters" aria-label="文章用途">
          {["全部用途", ...TRACK_ORDER].map((item, i) => {
            const query = new URLSearchParams({ category });
            if (i) query.set("track", item);
            return <Link key={item} to={`?${query}`} aria-current={item === (track ?? "全部用途") ? "page" : undefined}>{item}</Link>;
          })}
        </nav>
      )}
      {groups.map((group) => {
        const items = group.articles.filter((item) => filtered.includes(item));
        if (!items.length) return null;
        return (
          <section key={group.label} className="catalog-group" id={encodeURIComponent(group.label)}>
            <header>
              <h2>{group.label}</h2>
              {!track && group.intro && <p>{group.intro}</p>}
            </header>
            <ol>
              {items.map((item, i) => (
                <li key={item.slug}>
                  <Link to={`/articles/${item.slug}`}>
                    <span>{String(i + 1).padStart(2, "0")}</span>
                    {item.title}
                    {item.track && <small>{item.track}</small>}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      {!filtered.length && <Link to="/articles">此分类下暂无匹配文章，查看全部文章</Link>}
    </main>
  );
}
