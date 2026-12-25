import { Link, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowUpRight, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/base/sidebar";
import { ArticleDirectory } from "@/components/ArticleDirectory";
import { FloatingOutlineDock } from "@/components/FloatingOutlineDock";
import { CodeBlock } from "@/components/CodeBlock";
import { MarkdownArticle } from "@/components/MarkdownArticle";
import { NotFound } from "@/pages/NotFound";
import { articles } from "@/data/articles";
import { readingArticles, topicOf } from "@/data/navigation";
import { relatedArticles, searchGuide } from "@/data/reading";

export function ArticlePage() {
  const { slug } = useParams();
  const reducedMotion = useReducedMotion();
  const article = articles.find((item) => item.slug === slug);
  if (!article) return <NotFound />;
  const index = readingArticles.findIndex((item) => item.slug === slug);
  const previous = readingArticles[index - 1];
  const next = readingArticles[index + 1];
  const step = searchGuide.findIndex((entry) => entry.slug === slug);
  const related = relatedArticles(article, step, previous, next);
  const topic = topicOf(article);
  return (
    <main className="article-page shell">
      <SidebarProvider className="article-reading-shell">
        <ArticleDirectory slug={article.slug} />
        <div className="reading-toolbar">
          <Link to="/" className="back-link">
            <ArrowLeft />
            返回首页
          </Link>
          <div className="reading-tools">
            {article.markdownUrl && <Button asChild variant="ghost" size="sm"><a href={article.markdownUrl} download={`${article.slug}.md`} aria-label="下载 Markdown"><Download />Markdown</a></Button>}
            <SidebarTrigger
              className="mobile-directory-trigger"
              aria-label="打开文章目录"
            />
          </div>
        </div>
        <motion.div
          key={`content-${article.slug}`}
          className={`reading-layout${article.sections.length ? "" : " no-outline"}`}
          initial={{
            opacity: reducedMotion ? 1 : 0,
            y: reducedMotion ? 0 : 16,
          }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reducedMotion ? 0 : 0.28,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <article className="reading-content">
            <div className="article-meta">
              <Link className="topic-link" to={`/articles?category=${encodeURIComponent(article.category)}#${encodeURIComponent(topic)}`}>
                {topic}{article.track && ` · ${article.track}`}
              </Link>
              <span>
                {article.date} · {article.readTime} 分钟阅读
              </span>
            </div>
            <h1 className="anchored-heading">
              {article.title}
              <a
                href={`/articles/${article.slug}`}
                className="heading-anchor"
                aria-label="复制本文链接"
                title="点击复制本文链接"
                onClick={async (event) => {
                  event.preventDefault();
                  const url = `${window.location.origin}/articles/${article.slug}`;
                  try {
                    await navigator.clipboard.writeText(url);
                    toast.success("已复制本文链接");
                  } catch {
                    toast.error("复制失败，请手动复制地址栏");
                  }
                }}
              >
                #
              </a>
            </h1>
            {article.summary && <p className="article-lead">{article.summary}</p>}
            <div className="author-line">
              <span className="mini-avatar">Z.</span>
              <span>Zora</span>
              {!article.markdown && <span className="sample-label">示例文章</span>}
            </div>
            {article.markdown ? <MarkdownArticle article={article} /> : <div className="article-prose">
              {article.sections.map((section, index) => (
                <section key={section.heading} id={`section-${index}`}>
                  <h2 className="anchored-heading">
                    {section.heading}
                    <a
                      href={`#section-${index}`}
                      className="heading-anchor"
                      aria-label="复制此标题链接"
                      title="点击复制标题锚点链接"
                      onClick={async (event) => {
                        event.preventDefault();
                        const id = `section-${index}`;
                        window.history.replaceState(null, "", `#${id}`);
                        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
                        try {
                          await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#${id}`);
                          toast.success("已复制标题链接");
                        } catch {
                          toast.error("复制失败，请右键锚点复制链接");
                        }
                      }}
                    >
                      #
                    </a>
                  </h2>
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                  {section.code && <CodeBlock code={section.code} language={{ React: "tsx", TypeScript: "ts", Vue: "ts", CSS: "css", Go: "go" }[article.category]} />}
                </section>
              ))}
            </div>}
            {(related.length > 0 || step >= 0) && (
              <nav className="related-reading" aria-label="关联阅读">
                <h2>关联阅读</h2>
                {step >= 0 && <Link to="/articles#user-search">
                  <ArrowUpRight size={16} /> MySQL 专题导读 · 用户搜索与粉丝数排序（{step + 1}/{searchGuide.length}）
                </Link>}
                {step >= 0 && searchGuide[step + 1] && (
                  <Link to={searchGuide[step + 1].href}><ArrowUpRight size={16} />下一问 · {searchGuide[step + 1].label}</Link>
                )}
                {related.map((item) => (
                  <Link key={item.slug} to={`/articles/${item.slug}`}><ArrowUpRight size={16} />{item.title}</Link>
                ))}
              </nav>
            )}
            <nav className="article-pagination" aria-label="文章翻页">
              {previous && <Link className="page-link previous-page" to={`/articles/${previous.slug}`} rel="prev" aria-label={`Previous: ${previous.title}`}>
                <span>Previous</span><strong>{previous.title}</strong>
              </Link>}
              {next && <Link className="page-link next-page" to={`/articles/${next.slug}`} rel="next" aria-label={`Next: ${next.title}`}>
                <span>Next</span><strong>{next.title}</strong>
              </Link>}
            </nav>
          </article>
        </motion.div>
        <FloatingOutlineDock key={`outline-${article.slug}`} article={article} />
      </SidebarProvider>
    </main>
  );
}
