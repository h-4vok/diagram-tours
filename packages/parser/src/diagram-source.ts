import { parseDocument } from "yaml";

import { decodeMermaidEntities, encodeMermaidEntities } from "./mermaid-entities.js";

const FRONTMATTER_PATTERN = /^\uFEFF?\s*---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/u;
const DIRECTIVE_PATTERN = /%%(\{[\s\S]*?\})%%/gu;
const COMMENT_LINE_PATTERN = /^[ \t]*%%.*$/gmu;
const ACCESSIBLE_DESCRIPTION_PATTERN = /^[ \t]*accDescr\s*\{[^}]*\}/gmu;

type YamlRecord = Record<string, unknown>;

/** Drops the parts of a Mermaid source that never declare a focus target. */
export function stripDiagramMetadata(source: string): string {
  return source
    .replace(FRONTMATTER_PATTERN, "")
    .replace(DIRECTIVE_PATTERN, "")
    .replace(COMMENT_LINE_PATTERN, "")
    .replace(ACCESSIBLE_DESCRIPTION_PATTERN, "");
}

export function readFrontmatter(source: string): YamlRecord {
  return parseYamlRecord(FRONTMATTER_PATTERN.exec(source)?.[1]);
}

/** Reads the settings of one diagram type; as in Mermaid, an init directive wins over the frontmatter. */
export function readDiagramConfig(source: string, diagramType: string): YamlRecord {
  const directives = Array.from(source.replace(FRONTMATTER_PATTERN, "").matchAll(DIRECTIVE_PATTERN), ([, body]) =>
    parseYamlRecord(body)
  );
  const inits = directives.flatMap(({ init, initialize }) => [toRecord(init), toRecord(initialize)]);
  const typeConfigs = [toRecord(readFrontmatter(source).config), ...inits].map((config) => config[diagramType]);

  // `config` inside a directive stands for the settings of the current diagram type.
  return Object.assign({}, ...[...typeConfigs, ...inits.map(({ config }) => config)].map(toRecord)) as YamlRecord;
}

/** Turns text taken from the source into the characters Mermaid draws. */
export function decodeSourceText(text: string): string {
  return decodeMermaidEntities(encodeMermaidEntities(text));
}

/** Removes the quotes of a string; escaped control characters such as `\n` are drawn as whitespace. */
export function unquoteMermaidString(value: string): string {
  return value
    .replace(/^(["'])([\s\S]*)\1$/u, "$2")
    .replace(/\\(?:[bfnrtv0]|([\s\S]))/gu, (_escape, character: string | undefined) => character ?? " ");
}

function parseYamlRecord(text = ""): YamlRecord {
  return toRecord(parseDocument(text).toJS());
}

function toRecord(value: unknown): YamlRecord {
  return Object(value) as YamlRecord;
}
