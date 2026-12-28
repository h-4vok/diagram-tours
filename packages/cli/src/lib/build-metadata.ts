import type { PageSummary } from "@diagram-tour/core";

/** The head of a page that link previews read without running JavaScript. The player's page-metadata.svelte has the same tags. */
export function createMetadataTags(summary: PageSummary): string {
  const title = escapeHtml(summary.title);
  const description = escapeHtml(summary.description);

  return [
    `<title>${createPageTitle(title)}</title>`,
    `<meta name="description" content="${description}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Diagram Tours">',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    '<meta name="twitter:card" content="summary">',
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`
  ].join("\n");
}

/** The player is built once, before the tours are known, so the root page gets their summary afterwards. */
export function fillPageMetadata(html: string, summary: PageSummary): string {
  const title = escapeHtml(summary.title);
  const description = escapeHtml(summary.description);
  const contents = {
    description,
    "og:description": description,
    "og:title": title,
    "twitter:description": description,
    "twitter:title": title
  };

  return Object.entries(contents).reduce(
    (page, [name, content]) => fillMetaTag(page, name, content),
    html.replace(/<title>[^<]*<\/title>/u, () => `<title>${createPageTitle(title)}</title>`)
  );
}

function fillMetaTag(html: string, name: string, content: string): string {
  return html.replace(
    new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*`, "u"),
    (_match, start: string) => `${start}${content}`
  );
}

function createPageTitle(title: string): string {
  return title === "Diagram Tours" ? title : `${title} | Diagram Tour`;
}

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
