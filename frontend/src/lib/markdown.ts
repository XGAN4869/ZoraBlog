import { remark } from "remark";
import remarkGfm from "remark-gfm";
import type { Heading, Nodes, Root } from "mdast";

const parser = remark().use(remarkGfm);

function textOf(node: Nodes): string {
  if (node.type === "image") return node.alt ?? "";
  if (node.type === "code" && (node.lang === "drawio" || node.lang === "svg")) return "";
  if ("value" in node) return node.value;
  if ("children" in node) return node.children.map(textOf).join(node.type === "root" ? "\n" : "");
  return "";
}

function visitHeadings(node: Nodes, visit: (heading: Heading) => void) {
  if (node.type === "heading" && textOf(node).trim()) visit(node);
  if ("children" in node) node.children.forEach((child) => visitHeadings(child, visit));
}

function removeDocumentTitle(tree: Root, title?: string) {
  const first = tree.children[0];
  if (title && first?.type === "heading" && first.depth === 1 && textOf(first).trim() === title) {
    tree.children.shift();
  }
}

export function markdownDocument(markdown: string, title?: string) {
  const tree = parser.parse(markdown);
  removeDocumentTitle(tree, title);
  const outline: { heading: string; level: number }[] = [];
  visitHeadings(tree, (node) => outline.push({ heading: textOf(node).trim(), level: node.depth }));
  const text = textOf(tree);
  const chinese = text.match(/\p{Script=Han}/gu)?.length ?? 0;
  const words = text.match(/[a-zA-Z0-9]+/g)?.length ?? 0;
  return { outline, text, readTime: Math.max(1, Math.ceil(chinese / 400 + words / 200)) };
}

// The outline and renderer use the same AST traversal, including nested headings.
export function remarkArticleHeadings({ title }: { title?: string } = {}) {
  return (tree: Root) => {
    removeDocumentTitle(tree, title);
    let hasH1 = false;
    visitHeadings(tree, (node) => { if (node.depth === 1) hasH1 = true; });
    let index = 0;
    visitHeadings(tree, (node) => {
      node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id: `section-${index++}` } };
      node.depth = Math.min(6, Math.max(2, node.depth + (hasH1 ? 1 : 0))) as Heading["depth"];
    });
  };
}

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

function hastText(node: HastNode): string {
  if (node.type === "text") return node.value ?? "";
  return node.children?.map(hastText).join("") ?? "";
}

// Merge HTML table cells vertically when a body cell contains only `^`.
export function rehypeTableRowspan() {
  return (tree: HastNode) => {
    function visit(node: HastNode) {
      if (node.type === "element" && node.tagName === "tbody" && node.children) {
        const anchors: Array<HastNode | undefined> = [];
        for (const row of node.children) {
          if (row.type !== "element" || row.tagName !== "tr" || !row.children) continue;
          let colIndex = 0;
          const kept: HastNode[] = [];
          for (const child of row.children) {
            if (child.type !== "element" || (child.tagName !== "td" && child.tagName !== "th")) {
              kept.push(child);
              continue;
            }
            if (hastText(child).trim() === "^" && anchors[colIndex]) {
              const anchor = anchors[colIndex]!;
              anchor.properties = anchor.properties ?? {};
              const prev = Number(anchor.properties.rowSpan ?? 1);
              anchor.properties.rowSpan = prev + 1;
            } else {
              anchors[colIndex] = child;
              kept.push(child);
            }
            colIndex++;
          }
          row.children = kept;
        }
        return;
      }
      if (node.children) {
        for (const child of node.children) visit(child);
      }
    }
    visit(tree);
  };
}
