import type { DiagramElement } from "@diagram-tour/core";

import { annotateChartMark } from "./chart-mark";
import { annotateSankeyRenderedElement } from "./rendered-element";

export function annotateQuadrantElements(container: HTMLElement, elements: DiagramElement[]): void {
  const quadrants = container.querySelectorAll<SVGElement>("g.quadrant");
  // Mermaid draws points in reverse source order.
  const points = Array.from(container.querySelectorAll<SVGElement>("g.data-point")).reverse();

  elements.filter(({ kind }) => kind === "group").forEach((element) => {
    annotateSankeyRenderedElement(quadrants[Number(element.id.at(-1)) - 1], element);
  });
  elements.filter(({ kind }) => kind === "node").forEach((element, index) => {
    annotateSankeyRenderedElement(points[index], element);
    annotateChartMark(points[index]?.querySelector("circle"), element);
  });
}
