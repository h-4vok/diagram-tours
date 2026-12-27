import type { DiagramElement } from "@diagram-tour/core";

import {
  decodeSourceText,
  readDiagramConfig,
  readFrontmatter,
  stripDiagramMetadata,
  unquoteMermaidString
} from "./diagram-source.js";
import type { DiagramModel } from "./parser-contracts.js";
import { slug, uniqueId } from "./requirement-diagram-model.js";

const PACKET_KEY = "packet";
const HEADER_PATTERN = /^\s*packet(?:-beta)?\b/u;
const FIELD_PATTERN =
  /^\s*(?:(?<start>\d+)(?:\s*-\s*(?<end>\d+))?|\+\s*(?<bits>\d+))\s*:\s*(?<label>"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/gmu;
const TITLE_PATTERN = /^[ \t]*title[ \t]+((?:(?!%%).)+)/gmu;
const DEFAULT_BITS_PER_ROW = 32;

type PacketField = { end: number; label: string; start: number };
type FieldGroups = { bits?: string; end?: string; label: string; start?: string };

export function createPacketDiagramModel(source: string): DiagramModel {
  const statements = stripDiagramMetadata(source).replace(HEADER_PATTERN, "");
  const fields = readPacketFields(statements);

  return {
    elements: [
      { id: PACKET_KEY, kind: "group", label: readPacketTitle(source, statements) },
      ...createFieldElements(fields, readBitsPerRow(source))
    ],
    renderSource: source,
    type: "packet"
  };
}

function readPacketFields(source: string): PacketField[] {
  let nextBit = 0;

  return Array.from(source.matchAll(FIELD_PATTERN), (match) => {
    const groups = match.groups as FieldGroups;
    const start = nextBit;
    const end = readFieldEnd(groups, start);
    nextBit = end + 1;

    return { end, label: decodeSourceText(unquoteMermaidString(groups.label)).replace(/\s+/gu, " ").trim(), start };
  });
}

function readFieldEnd(groups: FieldGroups, start: number): number {
  return groups.bits === undefined ? Number(groups.end ?? groups.start) : start + Number(groups.bits) - 1;
}

/** Mermaid draws one rectangle per row a field touches; `renderMemberIds` has one entry for each. */
function createFieldElements(fields: PacketField[], bitsPerRow: number): DiagramElement[] {
  const usedIds = new Set([PACKET_KEY]);

  return fields.map((field) => {
    const id = uniqueId(createFieldKey(field), usedIds);
    const rows = Math.floor(field.end / bitsPerRow) - Math.floor(field.start / bitsPerRow) + 1;

    return {
      id,
      kind: "node",
      label: `${field.label} (${readBitRange(field)})`,
      renderMemberIds: Array.from({ length: rows }, (_row, index) => `${id}#${index}`)
    };
  });
}

function createFieldKey(field: PacketField): string {
  return `field-${slug(field.label) || slug(readBitRange(field))}`;
}

function readBitRange({ end, start }: PacketField): string {
  return start === end ? `bit ${start}` : `bits ${start}-${end}`;
}

/** The title statement wins over the frontmatter title, where Mermaid does not decode entities. */
function readPacketTitle(source: string, statements: string): string {
  const titles = Array.from(statements.matchAll(TITLE_PATTERN), ([, title]) => decodeSourceText(title!.trim()));

  return [String(readFrontmatter(source).title ?? ""), ...titles].filter(Boolean).at(-1) ?? "Packet";
}

function readBitsPerRow(source: string): number {
  return Number(readDiagramConfig(source, "packet").bitsPerRow ?? DEFAULT_BITS_PER_ROW);
}
