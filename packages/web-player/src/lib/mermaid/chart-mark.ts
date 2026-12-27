import type { DiagramElement } from "@diagram-tour/core";

import { setDiagramElementDataset } from "./rendered-element";

/** Annotates a data mark and pins its category color, which shared node styles would replace. */
export function annotateChartMark(mark: SVGElement | undefined, element: DiagramElement): void {
  if (mark === undefined) {
    return;
  }
  setDiagramElementDataset(mark, element);
  mark.style.fill = mark.getAttribute("fill") as string;
}
