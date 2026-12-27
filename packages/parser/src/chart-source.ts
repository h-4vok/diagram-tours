const FRONTMATTER_PATTERN = /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/u;
const HEADER_PATTERN = /^\s*(?:quadrantChart|xychart(?:-beta)?)\b(?:\s+(?:vertical|horizontal)\b)?/u;
const CONTEXT_PATTERN = /%%\{[\s\S]*?\}%%|^[ \t]*%%.*(?:\r?\n|$)|^[ \t]*accDescr\s*\{[^}]*\}/gmu;
// Quoted text is captured, so that it is kept. A quadrant title runs to the end of its line, an XY title ends at `;`.
const IGNORED_PATTERNS = {
  quadrantChart: /("[^"]*")|(?<=^|;)[ \t]*(?:title\b|accTitle\s*:|accDescr\s*:).*$|%%.*/gmu,
  xychart: /("[^"]*")|(?<=^|;)[ \t]*(?:accTitle\s*:|accDescr\s*:).*$|%%.*/gmu
};
const STATEMENT_PATTERN = /(?:"[^"]*"|\[[^\]"]*(?:"[^"]*"[^\]"]*)*\]|[^";\r\n])+/gu;
// shortcut: only common named entities are decoded, add the full HTML list when a label needs another one.
const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", apos: "'", copy: "\u00A9", euro: "\u20AC", gt: ">", hellip: "\u2026", lt: "<",
  mdash: "\u2014", nbsp: " ", ndash: "\u2013", pound: "\u00A3", quot: "\"", reg: "\u00AE", trade: "\u2122"
};

/** Chart source without frontmatter, directives, whole-line comments, or accessibility blocks. */
export function readChartSource(source: string): string {
  return source.replace(FRONTMATTER_PATTERN, "").replace(CONTEXT_PATTERN, "");
}

/** The label Mermaid draws, on one line: entities such as `#amp;` and `#35;` are decoded. */
export function readChartLabel(label: string): string {
  return label
    .replace(/#(\d{1,6});/gu, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/#(\w+);/gu, (entity, name: string) => NAMED_ENTITIES[name] ?? entity)
    .replace(/\s+/gu, " ")
    .trim();
}

/** The visible label is the key. Quotes and backslashes would break the player's attribute selectors. */
export function readChartLabelKey(label: string): string {
  return label.replace(/["\\]/gu, "");
}

/**
 * Quadrant and XY statements without header, metadata, or trailing comments. As in Mermaid, line breaks
 * and semicolons end a statement, except inside quotes and point coordinates, and quoted `%%` is text.
 */
export function readChartStatements(source: string, type: keyof typeof IGNORED_PATTERNS): string[] {
  const statements = readChartSource(source)
    .replace(HEADER_PATTERN, "")
    .replace(IGNORED_PATTERNS[type], "$1")
    .replace(/("[^"]*")|:\s*\[/gu, (_, quoted?: string) => quoted ?? ": [");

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
