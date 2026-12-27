import type { DiagramElement } from "@diagram-tour/core";

import { annotateChartMark } from "./chart-mark";
import { annotateSankeyRenderedElement, setDiagramElementDataset } from "./rendered-element";

export function annotateQuadrantElements(container: HTMLElement, elements: DiagramElement[]): void {
  const quadrants = container.querySelectorAll<SVGElement>("g.quadrant");
  // Mermaid draws points in reverse source order.
  const points = Array.from(container.querySelectorAll<SVGElement>("g.data-point")).reverse();

  elements.filter(({ kind }) => kind === "group").forEach((element) => {
    annotateSankeyRenderedElement(quadrants[Number(element.id.at(-1)) - 1], element);
  });
  const pointElements = elements.filter(({ kind }) => kind === "node");
  // Order is the only link between source and marks, so a different count could focus the wrong point.
  if (points.length !== pointElements.length) {
    return;
  }
  pointElements.forEach((element, index) => {
    const point = points[index]!;
    setDiagramElementDataset(point, element);
    annotateChartMark(point.querySelector("circle") as SVGElement, element);
  });
}
