import type { DiagramElement } from "@diagram-tour/core";

import { type RenderedDiagramElement, annotateSankeyRenderedElement } from "./rendered-element";

export function annotateSankeyElements(container: HTMLElement, elements: DiagramElement[]): void {
  const renderedNodes = Array.from(container.querySelectorAll<RenderedDiagramElement>(".nodes .node"));
  const renderedLabels = Array.from(container.querySelectorAll<RenderedDiagramElement>(".node-labels text"));

  elements.forEach((element, index) => {
    annotateSankeyRenderedElement(renderedNodes[index], element);
    annotateSankeyRenderedElement(renderedLabels[index], element);
  });
}
