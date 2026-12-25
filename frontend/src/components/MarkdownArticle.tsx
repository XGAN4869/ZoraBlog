import { createElement, type HTMLAttributes } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Article } from "@/data/articles";
import { markdownArticleHref, markdownAssetHref } from "@/data/notes";
import { rehypeTableRowspan, remarkArticleHeadings } from "@/lib/markdown";
import { remarkObsidian } from "@/lib/obsidian";
import { CodeBlock } from "@/components/CodeBlock";
import { DiagramBlock } from "@/components/DiagramBlock";
import "./MarkdownArticle.css";

async function copyHeadingUrl(id: string) {
  const url = `${window.location.origin}${window.location.pathname}#${id}`;
  window.history.replaceState(null, "", `#${id}`);
  try {
    await navigator.clipboard.writeText(url);
    toast.success("已复制标题链接");
  } catch {
    toast.error("复制失败，请右键锚点复制链接");
  }
}

function createAnchoredHeading(tag: "h2" | "h3" | "h4" | "h5" | "h6") {
  return function AnchoredHeading({ id, className, children, ...props }: HTMLAttributes<HTMLHeadingElement>) {
    if (!id) return createElement(tag, { className, ...props }, children);
    const mergedClass = className ? `${className} anchored-heading` : "anchored-heading";
    return createElement(
      tag,
      { id, className: mergedClass, ...props },
      children,
      <a
        href={`#${id}`}
        className="heading-anchor"
        aria-label="复制此标题链接"
        title="点击复制标题锚点链接"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
          void copyHeadingUrl(id);
        }}
      >
        #
      </a>,
    );
  };
}

const H2 = createAnchoredHeading("h2");
const H3 = createAnchoredHeading("h3");
const H4 = createAnchoredHeading("h4");
const H5 = createAnchoredHeading("h5");
const H6 = createAnchoredHeading("h6");

export function MarkdownArticle({ article }: { article: Article }) {
  return (
    <div className="article-prose markdown-prose">
      <Markdown skipHtml rehypePlugins={[rehypeTableRowspan]} remarkPlugins={[remarkGfm, [remarkArticleHeadings, { title: article.title }],
        [remarkObsidian, { resolve: (target: string, image: boolean) => image
          ? markdownAssetHref(target, article.source)
          : markdownArticleHref(target, article.source, true) ?? markdownAssetHref(target, article.source) }]]}
        components={{
          h2: H2,
          h3: H3,
          h4: H4,
          h5: H5,
          h6: H6,
          pre({ node, children }) {
            const code = node?.children.find((child) => child.type === "element" && child.tagName === "code");
            if (!code || code.type !== "element") return <pre>{children}</pre>;
            const content = code.children.map((child) => child.type === "text" ? child.value : "").join("").replace(/\n$/, "");
            const classes = Array.isArray(code.properties.className) ? code.properties.className : [];
            const language = classes.find((name) => typeof name === "string" && name.startsWith("language-"))?.toString().slice(9);
            if (language === "mermaid" || language === "svg") {
              return <DiagramBlock code={content} language={language} />;
            }
            return <CodeBlock code={content} language={language} />;
          },
          a({ href, children, title }) {
            const target = href?.startsWith("/articles/") ? href : markdownArticleHref(href ?? "", article.source);
            const asset = markdownAssetHref(href ?? "", article.source);
            return target ? <Link to={target} title={title}>{children}</Link> : <a href={asset ?? href} title={title} download={asset ? "" : undefined}>{children}</a>;
          },
          img({ src, alt, width }) {
            return <img src={markdownAssetHref(src ?? "", article.source) ?? src} alt={alt ?? ""} width={width} loading="lazy" decoding="async" />;
          },
        }}
      >{article.markdown ?? ""}</Markdown>
    </div>
  );
}
