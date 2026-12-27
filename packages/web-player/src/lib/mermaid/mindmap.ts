import type { DiagramElement } from "@diagram-tour/core";

import { type RenderedDiagramElement, annotateSankeyRenderedElement } from "./rendered-element";

export function annotateMindmapElements(container: HTMLElement, elements: DiagramElement[]): void {
  const renderedNodes = Array.from(container.querySelectorAll<RenderedDiagramElement>(".mindmap-node"));

  elements.forEach((element, index) => annotateSankeyRenderedElement(renderedNodes[index], element));
}
