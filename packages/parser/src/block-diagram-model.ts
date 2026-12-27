import type { DiagramElement } from "@diagram-tour/core";

import { decodeSourceText, stripDiagramMetadata } from "./diagram-source.js";
import type { DiagramModel } from "./parser-contracts.js";
import { slug, uniqueId } from "./requirement-diagram-model.js";

/** Mermaid 11.13 reads `==` and `~~~` as block IDs, so only solid and dotted links exist here. */
const LINK = String.raw`(?:--+[-xo>]|-?\.+-[xo>]?)`;
/* Exact delimiters, longest first: a character class would swallow the dashes of an adjacent link. */
const SHAPE_START = String.raw`(?:\(-|\(\(\(|\(\(|\(\[|\(|\{\{|\{|>|\[\[|\[\||\[\(|\[\\|\[/|<\[|\[)`;
const SHAPE_END = String.raw`(?:-\)|\)\)\)|\)\)|\)\]|\)|\}\}|\}|\]\]|\]\)|\]>\s*\([^)]*\)|\\\]|/\]|\|\]|\])`;
const TOKEN_PATTERN = new RegExp(
  [
    String.raw`(?:classDef|class|style)\s[^\n]*`,
    String.raw`columns\s+(?:auto|\d+)`,
    String.raw`space(?::\d+)?(?=\s|$)`,
    String.raw`(?:block(?:-beta)?|end)(?=\s|$)`,
    String.raw`(?<link><?(?:(?:--|-\.)\s*"[^"]*"\s*[xo<]?)?${LINK})`,
    String.raw`(?:block:\s*)?(?<id>[^([\n\-){}\s<>:]+)(?:\s*${SHAPE_START}"[^"]*"${SHAPE_END})?(?:\s*:\d+)?`
  ].join("|"),
  "gu"
);

type BlockNode = Pick<DiagramElement, "id" | "kind" | "label">;
type BlockStatement = { linkLabels: string[]; nodes: BlockNode[] };
type BlockLink = { label: string; sourceId: string; targetId: string };

export function createBlockDiagramModel(source: string): DiagramModel {
  const statements = readBlockStatements(stripDiagramMetadata(source));
  const nodes = new Map<string, DiagramElement>();

  statements.flatMap(readRenderedNodes).forEach((node) => registerBlockNode(nodes, node));

  return {
    elements: [...nodes.values(), ...createLinkElements(statements.flatMap(readRenderedLinks), nodes)],
    renderSource: source,
    type: "block"
  };
}

function readBlockStatements(source: string): BlockStatement[] {
  const statements: BlockStatement[] = [];

  for (const { 0: text, groups } of source.matchAll(TOKEN_PATTERN)) {
    const { id, link } = groups as { id?: string; link?: string };
    appendLink(statements, link);
    appendNode(statements, id, text);
  }

  return statements;
}

function appendLink(statements: BlockStatement[], link: string | undefined): void {
  if (link !== undefined) {
    statements.at(-1)?.linkLabels.push(readQuotedText(link));
  }
}

function appendNode(statements: BlockStatement[], id: string | undefined, text: string): void {
  if (id === undefined) {
    return;
  }
  const node = createBlockNode(id, text);
  const current = statements.at(-1);

  if (awaitsLinkTarget(current)) {
    current.nodes.push(node);
    return;
  }
  statements.push({ linkLabels: [], nodes: [node] });
}

function awaitsLinkTarget(statement: BlockStatement | undefined): statement is BlockStatement {
  return statement !== undefined && statement.linkLabels.length === statement.nodes.length;
}

function createBlockNode(id: string, text: string): BlockNode {
  return {
    id,
    kind: text.startsWith("block:") ? "group" : "node",
    label: readQuotedText(text) || id
  };
}

/** Mermaid 11.13 keeps only the last block of a chain such as `a --> b --> c`. */
function readRenderedNodes(statement: BlockStatement): BlockNode[] {
  return statement.linkLabels.length > 1 ? statement.nodes.slice(-1) : statement.nodes;
}

function readRenderedLinks({ linkLabels, nodes }: BlockStatement): BlockLink[] {
  return linkLabels.length === 1 && nodes.length === 2
    ? [{ label: linkLabels[0]!, sourceId: nodes[0]!.id, targetId: nodes[1]!.id }]
    : [];
}

/** Repeated IDs merge into one block: the latest explicit label wins and a group stays a group. */
function registerBlockNode(nodes: Map<string, DiagramElement>, node: BlockNode): void {
  const known = nodes.get(node.id) ?? node;

  nodes.set(node.id, {
    id: node.id,
    kind: known.kind === "group" ? known.kind : node.kind,
    label: readLatestLabel(known, node),
    renderId: node.id
  });
}

function readLatestLabel(known: BlockNode, node: BlockNode): string {
  return node.label === node.id ? known.label : node.label;
}

function createLinkElements(links: BlockLink[], nodes: Map<string, DiagramElement>): DiagramElement[] {
  const usedIds = new Set(nodes.keys());
  const counts = new Map<string, number>();

  return links.map((link) => {
    const endpoints = `${link.sourceId}-${link.targetId}`;
    const count = (counts.get(endpoints) ?? 0) + 1;
    counts.set(endpoints, count);

    return {
      id: uniqueId(createLinkKey(link), usedIds),
      kind: "relationship",
      label: createLinkLabel(link, nodes),
      renderId: `${count}-${endpoints}`
    };
  });
}

function createLinkKey(link: BlockLink): string {
  return `relationship-${slug(link.sourceId)}-to-${slug(link.targetId)}-${slug(link.label) || "unlabeled"}`;
}

function createLinkLabel(link: BlockLink, nodes: Map<string, DiagramElement>): string {
  const endpoints = `${nodes.get(link.sourceId)!.label} → ${nodes.get(link.targetId)!.label}`;

  return link.label === "" ? endpoints : `${endpoints}: ${link.label}`;
}

function readQuotedText(text: string): string {
  const quoted = /"([^"]*)"/u.exec(text)?.[1] ?? "";

  return decodeSourceText(quoted.replace(/<[^>]*>|&nbsp;/gu, " ")).replace(/\s+/gu, " ").trim();
}
