const FRONTMATTER_PATTERN = /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/u;
const HEADER_PATTERN = /^\s*(?:quadrantChart|xychart(?:-beta)?)\b(?:\s+(?:vertical|horizontal)\b)?/u;
const CONTEXT_PATTERN = /%%\{[\s\S]*?\}%%|^[ \t]*%%.*(?:\r?\n|$)|^[ \t]*accDescr\s*\{[^}]*\}/gmu;
const TITLE_PATTERN = /^[ \t]*(?:title\b|accTitle\s*:|accDescr\s*:).*$/gmu;
const TRAILING_COMMENT_PATTERN = /("[^"]*")|%%.*/gu;
const STATEMENT_PATTERN = /(?:"[^"]*"|\[[^\]"]*(?:"[^"]*"[^\]"]*)*\]|[^";\r\n])+/gu;

/** Chart source without frontmatter, directives, whole-line comments, or accessibility blocks. */
export function readChartSource(source: string): string {
  return source.replace(FRONTMATTER_PATTERN, "").replace(CONTEXT_PATTERN, "");
}

/** Chart labels on one line, since a label may contain line breaks. */
export function readChartLabel(label: string): string {
  return label.replace(/\s+/gu, " ").trim();
}

/** The visible label is the key. Quotes and backslashes would break the player's attribute selectors. */
export function readChartLabelKey(label: string): string {
  return label.replace(/["\\]/gu, "");
}

/**
 * Quadrant and XY statements without header, titles, or trailing comments. As in Mermaid, line breaks
 * and semicolons end a statement, except inside quotes and point coordinates, and quoted `%%` is text.
 */
export function readChartStatements(source: string): string[] {
  const statements = readChartSource(source)
    .replace(HEADER_PATTERN, "")
    .replace(TITLE_PATTERN, "")
    .replace(TRAILING_COMMENT_PATTERN, "$1")
    .replace(/:\s*\[/gu, ": [");

  return Array.from(statements.matchAll(STATEMENT_PATTERN), ([statement]) => statement);
}

/** Repeated keys take the next free numeric suffix in source order. */
export function createChartKey(baseKey: string, usedKeys: Set<string>): string {
  let key = baseKey;
  for (let suffix = 2; usedKeys.has(key); suffix += 1) {
    key = `${baseKey}-${suffix}`;
  }
  usedKeys.add(key);
  return key;
}
