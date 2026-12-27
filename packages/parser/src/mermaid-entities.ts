// shortcut: only common named entities are decoded, add the full HTML list when a label needs another one.
const NAMED_ENTITIES = new Map(Object.entries({
  amp: "&", apos: "'", copy: "\u00A9", euro: "\u20AC", gt: ">", hellip: "\u2026", lt: "<",
  mdash: "\u2014", nbsp: " ", ndash: "\u2013", pound: "\u00A3", quot: "\"", reg: "\u00AE", trade: "\u2122"
}));

/**
 * Replaces entities such as `#quot;` and `#35;` with the placeholders Mermaid uses, before it parses.
 * Run it on the whole source, so that the `#` and `;` of an entity are never read as syntax.
 */
export function encodeMermaidEntities(source: string): string {
  return source
    .replace(/#(\d+);/gu, "\uFB02\u00B0\u00B0$1\u00B6\u00DF")
    .replace(/#(\w+);/gu, "\uFB02\u00B0$1\u00B6\u00DF");
}

/** Turns the placeholders into the characters Mermaid draws. An unknown entity returns to its source form. */
export function decodeMermaidEntities(text: string): string {
  return text
    .replace(/\uFB02\u00B0\u00B0(\d{1,6})\u00B6\u00DF/gu, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/\uFB02\u00B0{1,2}(\w+)\u00B6\u00DF/gu, (_, name: string) => NAMED_ENTITIES.get(name) ?? `#${name};`);
}
