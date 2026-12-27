const FRONTMATTER_PATTERN = /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/u;
const CONTEXT_PATTERN = /%%\{[\s\S]*?\}%%|^[ \t]*accDescr\s*\{[^}]*\}|^[ \t]*%%.*$/gmu;

/** Chart source lines without frontmatter, directives, comments, or accessibility blocks. */
export function readChartLines(source: string): string[] {
  return source.replace(FRONTMATTER_PATTERN, "").replace(CONTEXT_PATTERN, "").split(/\r?\n/u);
}

/** The visible label is the key. Quotes and backslashes would break the player's attribute selectors. */
export function readChartLabelKey(label: string): string {
  return label.replace(/["\\]/gu, "");
}
