import type { DiagramElement } from "@diagram-tour/core";

import { annotateChartMark } from "./chart-mark";
import { annotateSankeyRenderedElement } from "./rendered-element";

// Below this share of the pie, the percentage is wider than its slice.
const MIN_LABELED_SHARE = 0.04;

export function annotatePieElements(container: HTMLElement, elements: DiagramElement[]): void {
  const legendEntries = container.querySelectorAll<SVGElement>("g.legend");
  const arcs = container.querySelectorAll<SVGElement>("path.pieCircle");
  const percentages = container.querySelectorAll<SVGElement>("text.slice");
  const drawnSlices = readDrawnSlices(elements);
  const labeledCount = drawnSlices.filter(({ share }) => share >= MIN_LABELED_SHARE).length;

  // Order is the only link between source and marks, so a different count could focus the wrong slice.
  if (legendEntries.length !== elements.length || arcs.length !== drawnSlices.length) {
    return;
  }
  elements.forEach((element, index) => annotateSankeyRenderedElement(legendEntries[index], element));
  drawnSlices.forEach(({ element }, index) => {
    annotateChartMark(arcs[index]!, element);
    annotateSankeyRenderedElement(percentages[index], element);
  });
  Array.from(percentages).slice(labeledCount).forEach((percentage) => percentage.remove());
}

/** Mermaid draws arcs from largest to smallest and skips slices under 1%. */
function readDrawnSlices(elements: DiagramElement[]): Array<{ element: DiagramElement; share: number }> {
  const total = elements.reduce((sum, element) => sum + readSliceValue(element), 0);

  return elements
    .map((element) => ({ element, share: readSliceValue(element) / total }))
    .filter(({ share }) => share * 100 >= 1)
    .sort((left, right) => right.share - left.share);
}

function readSliceValue(element: DiagramElement): number {
  return element.data?.value as number;
}
