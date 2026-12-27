import type { DiagramElement } from "@diagram-tour/core";

import { annotateChartMark } from "./chart-mark";
import { setAuxiliaryDiagramElementDataset, setDiagramElementDataset } from "./rendered-element";
import { normalizeRenderedSvg } from "./rendered-svg";

const LEGEND_COLUMNS = 3;
const LEGEND_INSET = 60;
const LEGEND_ROW_HEIGHT = 28;
const LEGEND_SWATCH_SIZE = 16;
/** Height a value label takes above its baseline, with its highlight and a small gap. */
const VALUE_HEIGHT = 20;

type LegendEntry = { color: string; series: DiagramElement };

export function annotateXyChartElements(container: HTMLElement, elements: DiagramElement[]): void {
  const svg = container.querySelector<SVGSVGElement>("svg");
  if (svg === null) {
    return;
  }
  const legend: LegendEntry[] = [];
  const values = appendSvgElement(svg, "g", { class: "xychart-values" });
  elements.filter(({ kind }) => kind === "group").forEach((series) => {
    const group = readSeriesGroup(svg, series);
    if (group !== null) {
      setDiagramElementDataset(group, series);
      annotatePoints(group, elements.filter(({ renderParentId }) => renderParentId === series.id), values);
      legend.push({ color: readSeriesColor(group), series });
    }
  });
  reserveValueSpace(svg, values);
  appendLegend(svg, legend.filter(({ series }) => series.renderLabel !== undefined));
  normalizeRenderedSvg(container);
}

function readSeriesGroup(svg: SVGSVGElement, series: DiagramElement): SVGElement | null {
  return svg.querySelector<SVGElement>(`.plot > [class$="-plot-${series.renderOrder}"]`);
}

function annotatePoints(group: SVGElement, points: DiagramElement[], values: SVGElement): void {
  const path = group.querySelector("path");
  const marks = path === null ? Array.from(group.querySelectorAll("rect")) : appendLineMarkers(group, path);

  marks.slice(0, points.length).forEach((mark, index) => {
    annotateChartMark(mark, points[index]!);
    appendValue(values, mark, points[index]!);
  });
}

/** Mermaid draws a line series as one path, so each vertex gets a marker that can be focused. */
function appendLineMarkers(group: SVGElement, path: SVGPathElement): SVGElement[] {
  const color = path.getAttribute("stroke") as string;
  path.style.fill = "none";
  path.style.setProperty("stroke", color, "important");

  return Array.from((path.getAttribute("d") as string).matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/gu), ([, x, y]) =>
    appendSvgElement(group, "circle", { cx: x!, cy: y!, fill: color, r: "5" })
  );
}

/** Mermaid prints no reliable per-series values, so a focused point shows its own. */
function appendValue(values: SVGElement, mark: SVGElement, point: DiagramElement): void {
  const position = mark.tagName === "rect"
    ? { x: readNumber(mark, "x") + readNumber(mark, "width") / 2, y: readNumber(mark, "y") - 12 }
    : { x: readNumber(mark, "cx"), y: readNumber(mark, "cy") - 18 };
  const value = appendSvgElement(values, "text", { "text-anchor": "middle", x: `${position.x}`, y: `${position.y}` });
  value.textContent = String(point.data?.y);
  setDiagramElementDataset(value, point);
  setAuxiliaryDiagramElementDataset(value);
}

/** Mermaid leaves no room above its highest mark, so the space above the plot grows to fit the value. */
function reserveValueSpace(svg: SVGSVGElement, values: SVGElement): void {
  const title = svg.querySelector<SVGElement>(".chart-title text");
  const plotTop = title === null ? 0 : readTitleBottom(title);
  const valueTops = Array.from(values.children, (value) => readNumber(value, "y") - VALUE_HEIGHT);
  const missing = plotTop - Math.min(plotTop, ...valueTops);

  svg.querySelector(".chart-title")?.setAttribute("transform", `translate(0, ${-missing})`);
  extendTop(svg, missing);
}

/** Mermaid centers the title on the y of its translate transform. */
function readTitleBottom(title: SVGElement): number {
  const [, y] = (title.getAttribute("transform") as string).match(/[\d.]+/gu) as [string, string];

  return Number(y) + readNumber(title, "font-size") / 2;
}

/** Grows the drawing upward and returns its new top edge. */
function extendTop(svg: SVGSVGElement, size: number): number {
  const [left, top, width, height] = readViewBox(svg);
  svg.setAttribute("viewBox", `${left} ${top - size} ${width} ${height + size}`);

  return top - size;
}

function readViewBox(svg: SVGSVGElement): [number, number, number, number] {
  return (svg.getAttribute("viewBox") as string).split(" ").map(Number) as [number, number, number, number];
}

/** Mermaid parses series names but never draws them, so the player adds the legend. */
function appendLegend(svg: SVGSVGElement, entries: LegendEntry[]): void {
  const rows = Math.ceil(entries.length / LEGEND_COLUMNS);
  const columnWidth = (readViewBox(svg)[2] - LEGEND_INSET) / LEGEND_COLUMNS;
  const top = extendTop(svg, rows * LEGEND_ROW_HEIGHT);

  entries.forEach((entry, index) => {
    const x = LEGEND_INSET + (index % LEGEND_COLUMNS) * columnWidth;
    const y = top + Math.floor(index / LEGEND_COLUMNS) * LEGEND_ROW_HEIGHT;
    appendLegendEntry(svg, entry, `translate(${x}, ${y})`);
  });
}

function appendLegendEntry(svg: SVGSVGElement, { color, series }: LegendEntry, transform: string): void {
  const entry = appendSvgElement(svg, "g", { class: "xychart-legend", transform });
  const size = String(LEGEND_SWATCH_SIZE);
  const swatch = appendSvgElement(entry, "rect", { height: size, width: size, y: "4" });
  swatch.style.fill = color;
  appendSvgElement(entry, "text", { x: "26", y: "17" }).textContent = series.label;
  setDiagramElementDataset(entry, series);
}

function readSeriesColor(group: SVGElement): string {
  return group.querySelector("rect, circle")?.getAttribute("fill") ?? "none";
}

function readNumber(element: Element, attribute: string): number {
  return Number(element.getAttribute(attribute));
}

function appendSvgElement(parent: SVGElement, name: string, attributes: Record<string, string>): SVGElement {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.entries(attributes).forEach(([attribute, value]) => element.setAttribute(attribute, value));
  parent.appendChild(element);

  return element;
}
