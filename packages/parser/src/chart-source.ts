const FRONTMATTER_PATTERN = /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/u;
const HEADER_PATTERN = /^\s*(?:quadrantChart|xychart(?:-beta)?)\b(?:\s+(?:vertical|horizontal)\b)?/u;
const CONTEXT_PATTERN = /%%\{[\s\S]*?\}%%|^[ \t]*accDescr\s*\{[^}]*\}|^[ \t]*%%.*$/gmu;

/** Chart source lines without frontmatter, directives, comments, or accessibility blocks. */
export function readChartLines(source: string): string[] {
  return source.replace(FRONTMATTER_PATTERN, "").replace(CONTEXT_PATTERN, "").split(/\r?\n/u);
}

/** The visible label is the key. Quotes and backslashes would break the player's attribute selectors. */
export function readChartLabelKey(label: string): string {
  return label.replace(/["\\]/gu, "");
}

/** Chart lines without the header, split at semicolons outside quotes, as Mermaid does. */
export function readChartStatements(source: string): string[] {
  return readChartLines(source).flatMap((line) =>
    line.replace(HEADER_PATTERN, "").match(/(?:"[^"]*"|[^";])+/gu) ?? []
  );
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
