import type { DiagramElement } from "@diagram-tour/core";

import {
  type RenderedDiagramElement,
  normalizeTextContent,
  setDiagramElementDataset
} from "./rendered-element";

export function annotateZenUmlElements(container: HTMLElement, elements: DiagramElement[]): void {
  const renderedTexts = Array.from(container.querySelectorAll<RenderedDiagramElement>("text, foreignObject"));
  const nextMatch = new Map<DiagramElement["kind"], number>([
    ["node", 0], ["participant", 0], ["message", 0], ["group", 0]
  ]);

  elements.forEach((element) => annotateZenUmlElement(renderedTexts, nextMatch, element));
}

function annotateZenUmlElement(
  renderedTexts: RenderedDiagramElement[],
  nextMatch: Map<DiagramElement["kind"], number>,
  element: DiagramElement
): void {
  const matchIndex = readZenUmlMatchIndex(renderedTexts, nextMatch.get(element.kind)!, element);

  if (matchIndex === -1) {
    return;
  }

  const text = renderedTexts[matchIndex]!;
  nextMatch.set(element.kind, matchIndex + 1);
  setDiagramElementDataset(readZenUmlTarget(text), element);
  setDiagramElementDataset(text, element);
}

function readZenUmlTarget(text: RenderedDiagramElement): RenderedDiagramElement {
  const group = text.closest("g");
  return group === null ? text : group;
}

function readZenUmlMatchIndex(
  renderedTexts: RenderedDiagramElement[],
  start: number,
  element: DiagramElement
): number {
  return renderedTexts.findIndex((text, index) => index >= start && isZenUmlLabelMatch(text, element));
}

function isZenUmlLabelMatch(text: RenderedDiagramElement, element: DiagramElement): boolean {
  const rendered = normalizeTextContent(text).toLowerCase();
  const expected = readZenUmlExpectedLabel(element).toLowerCase();

  if (rendered === expected) {
    return true;
  }
  return isZenUmlSubstringMatch(rendered, expected, element.kind);
}

function isZenUmlSubstringMatch(rendered: string, expected: string, kind: DiagramElement["kind"]): boolean {
  return kind !== "participant" && expected.length > 0 && rendered.includes(expected);
}

function readZenUmlExpectedLabel(element: DiagramElement): string {
  return element.kind === "group" ? element.label.replace(/^[^:]+:\s*/u, "") : element.label;
}
