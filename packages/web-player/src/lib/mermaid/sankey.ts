import type { DiagramElement } from "@diagram-tour/core";

import { type RenderedDiagramElement, annotateSankeyRenderedElement } from "./rendered-element";

const CHART_COLOR_COUNT = 8;

export function annotateSankeyElements(container: HTMLElement, elements: DiagramElement[]): void {
  const renderedNodes = Array.from(container.querySelectorAll<RenderedDiagramElement>(".nodes .node"));
  const renderedLabels = Array.from(container.querySelectorAll<RenderedDiagramElement>(".node-labels text"));

  elements.forEach((element, index) => {
    annotateSankeyRenderedElement(renderedNodes[index], element);
    annotateSankeyRenderedElement(renderedLabels[index], element);
  });
  applyChartPalette(container);
  container.querySelector(".links")?.after(...container.querySelectorAll(".nodes, .node-labels"));
}

/* Mermaid hardcodes its own series colors in the bars and in the link gradients. */
function applyChartPalette(container: HTMLElement): void {
  const bars = Array.from(container.querySelectorAll<SVGElement>(".nodes .node rect"));
  const seriesColors = [...new Set(bars.map((bar) => bar.getAttribute("fill")))];
  const readChartColor = (color: string | null) => `var(--chart-${(seriesColors.indexOf(color) % CHART_COLOR_COUNT) + 1})`;

  bars.forEach((bar) => bar.style.setProperty("--series-color", readChartColor(bar.getAttribute("fill"))));
  container.querySelectorAll<SVGElement>(".links stop").forEach((stop) => {
    stop.style.setProperty("stop-color", readChartColor(stop.getAttribute("stop-color")));
  });
}
