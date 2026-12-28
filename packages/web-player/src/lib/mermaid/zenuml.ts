import type { DiagramElement } from "@diagram-tour/core";

import {
  type RenderedDiagramElement,
  normalizeTextContent,
  setDiagramElementDataset
} from "./rendered-element";

export function annotateZenUmlElements(container: HTMLElement, elements: DiagramElement[]): void {
  const renderedTexts = Array.from(container.querySelectorAll<RenderedDiagramElement>("text, foreignObject"));

  elements.forEach((element) => annotateZenUmlElement(renderedTexts, element));
}

function annotateZenUmlElement(renderedTexts: RenderedDiagramElement[], element: DiagramElement): void {
  // ZenUML draws returns after later calls, so take the first unclaimed match instead of reading in source order.
  const text = renderedTexts.find((candidate) =>
    candidate.dataset.diagramElementId === undefined && isZenUmlLabelMatch(candidate, element));

  if (text === undefined) {
    return;
  }
  setDiagramElementDataset(readZenUmlTarget(text), element);
  setDiagramElementDataset(text, element);
}

function readZenUmlTarget(text: RenderedDiagramElement): RenderedDiagramElement {
  const group = text.closest("g");
  return group === null ? text : group;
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
