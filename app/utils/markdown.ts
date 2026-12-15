import MarkdownIt from "markdown-it";

// The HTML of the source is escaped and javascript: links are dropped, so the output is safe for v-html
const markdown = new MarkdownIt({ html: false, linkify: true });

// A link must not replace the app
markdown.core.ruler.push("external_links", ({ tokens }) => {
  const links = tokens
    .flatMap((token) => token.children ?? [])
    .filter((token) => token.type === "link_open");
  for (const link of links) {
    link.attrSet("target", "_blank");
    link.attrSet("rel", "noopener noreferrer");
  }
});

function renderMarkdown(source: string): string {
  return markdown.render(source);
}

export { renderMarkdown };
