import { decodeMermaidEntities, encodeMermaidEntities } from "./mermaid-entities.js";

const FRONTMATTER_PATTERN = /^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/u;
const DIRECTIVE_PATTERN = /%%\{[\s\S]*?\}%%/gu;
const ACCESSIBLE_DESCRIPTION_PATTERN = /^[ \t]*accDescr\s*\{[^}]*\}?/gimu;
const LINE_BREAK_PATTERN = /<br\s*\/?>/giu;
const METADATA_PATTERN = /^(?:$|%|title\s|acc(?:Title|Descr)\s*:)/iu;

/**
 * Statements after the diagram header, without comments, directives, titles, accessibility metadata, or `<br>` tags.
 * Entities stay encoded as Mermaid encodes them, so their `#` and `;` are not read as syntax. Decode them for display.
 * What `#` means elsewhere differs by diagram type, so each parser handles it.
 */
export function readDiagramStatements(source: string, header: string): string[] {
  const body = encodeMermaidEntities(source)
    .replace(/^\uFEFF/u, "")
    .replace(FRONTMATTER_PATTERN, "")
    .replace(DIRECTIVE_PATTERN, "")
    .replace(ACCESSIBLE_DESCRIPTION_PATTERN, "")
    .replace(LINE_BREAK_PATTERN, " ")
    .replace(new RegExp(`^[\\s\\S]*?^[ \\t]*${header}\\b`, "mu"), "");

  return body
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => !METADATA_PATTERN.test(line));
}

export function readSectionName(statement: string): string | null {
  return /^section\s+(.+)$/iu.exec(statement)?.[1] ?? null;
}

export function createSemanticKey(...parts: string[]): string {
  return parts.map((part) => slug(decodeMermaidEntities(part))).filter((part) => part.length > 0).join("-");
}

export function reserveUniqueId(baseId: string, usedIds: Set<string>): string {
  let id = baseId;
  for (let suffix = 2; usedIds.has(id); suffix += 1) {
    id = `${baseId}-${suffix}`;
  }
  usedIds.add(id);
  return id;
}

function slug(value: string): string {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/gu, "");
}
