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
const VALUE_MARK_GAP = 10;
const PLOT_CLIP_ID = "diagram-tour-xychart-plot";

type LegendEntry = { color: string; series: DiagramElement };
type PlotArea = { bottom: number; left: number; right: number; top: number };
type Point = { x: number; y: number };
type ValueLayer = { group: SVGElement; isHorizontal: boolean; plot: PlotArea };

export function annotateXyChartElements(container: HTMLElement, elements: DiagramElement[]): void {
  const svg = container.querySelector<SVGSVGElement>("svg");
  if (svg === null) {
    return;
  }
  const legend: LegendEntry[] = [];
  const values = createValueLayer(svg);
  elements.filter(({ kind }) => kind === "group").forEach((series) => {
    const group = readSeriesGroup(svg, series);
    if (group !== null) {
      setDiagramElementDataset(group, series);
      annotatePoints(group, elements.filter(({ renderParentId }) => renderParentId === series.id), values);
      legend.push({ color: readSeriesColor(group), series });
    }
  });
  clipPlot(svg, values.plot);
  reserveValueSpace(svg, values.group);
  appendLegend(svg, legend.filter(({ series }) => series.renderLabel !== undefined));
  normalizeRenderedSvg(container);
}

function readSeriesGroup(svg: SVGSVGElement, series: DiagramElement): SVGElement | null {
  return svg.querySelector<SVGElement>(`.plot > [class$="-plot-${series.renderOrder}"]`);
}

function annotatePoints(group: SVGElement, points: DiagramElement[], values: ValueLayer): void {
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

function createValueLayer(svg: SVGSVGElement): ValueLayer {
  return {
    group: appendSvgElement(svg, "g", { class: "xychart-values" }),
    isHorizontal: svg.querySelector(".top-axis") !== null,
    plot: readPlotArea(svg)
  };
}

/** The two axis lines span the plot. Without both, the plot is the drawing below the title. */
function readPlotArea(svg: SVGSVGElement): PlotArea {
  const lines = Array.from(svg.querySelectorAll(".axis-line path, .axisl-line path"), (line) => line.getAttribute("d"));
  const [left, , width, height] = readViewBox(svg);
  const corners = lines.length === 2 ? lines.join(" ") : `${left},${readTitleBottom(svg)} ${width},${height}`;
  const points = Array.from(corners.matchAll(/([\d.]+),([\d.]+)/gu), ([, x, y]) => ({ x: Number(x), y: Number(y) }));
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);

  return { bottom: Math.max(...ys), left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys) };
}

/** Keeps marks past the axis range off the title and the legend. */
function clipPlot(svg: SVGSVGElement, { top }: PlotArea): void {
  const [left, , width, height] = readViewBox(svg);
  const clip = appendSvgElement(svg, "clipPath", { id: PLOT_CLIP_ID });
  const y = top - VALUE_MARK_GAP;
  appendSvgElement(clip, "rect", { height: `${height - y}`, width: `${width}`, x: `${left}`, y: `${y}` });
  svg.querySelector(".plot")?.setAttribute("clip-path", `url(#${PLOT_CLIP_ID})`);
}

/** Mermaid prints no reliable per-series values, so a focused point shows its own. */
function appendValue(values: ValueLayer, mark: SVGElement, point: DiagramElement): void {
  const text = String(point.data?.y);
  const { x, y } = keepInPlot(readValuePosition(mark, values), text, values);
  const value = appendSvgElement(values.group, "text", { "text-anchor": "middle", x: `${x}`, y: `${y}` });
  value.textContent = text;
  setDiagramElementDataset(value, point);
  setAuxiliaryDiagramElementDataset(value);
}

/** Above a marker or a vertical bar, and inside a horizontal bar. */
function readValuePosition(mark: SVGElement, { isHorizontal, plot }: ValueLayer): Point {
  if (mark.tagName === "circle") {
    return { x: readNumber(mark, "cx"), y: readNumber(mark, "cy") - 18 };
  }
  const x = readNumber(mark, "x");
  const y = readNumber(mark, "y");
  const right = x + readNumber(mark, "width");

  return isHorizontal
    ? { x: (x + Math.min(right, plot.right)) / 2, y: y + readNumber(mark, "height") / 2 + 5 }
    : { x: (x + right) / 2, y: y - 12 };
}

/** Mermaid draws marks past the axis range, so their values stop at the edge of the plot. */
function keepInPlot({ x, y }: Point, text: string, { isHorizontal, plot }: ValueLayer): Point {
  const halfWidth = text.length * 5 + 6;
  const top = plot.top + (isHorizontal ? VALUE_HEIGHT : -VALUE_MARK_GAP);

  return {
    x: clamp(x, plot.left + halfWidth, plot.right - halfWidth),
    y: clamp(y, top, plot.bottom - VALUE_MARK_GAP)
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Mermaid leaves no room above its highest mark, so the space above the plot grows to fit the value. */
function reserveValueSpace(svg: SVGSVGElement, values: SVGElement): void {
  const titleBottom = readTitleBottom(svg);
  const valueTops = Array.from(values.children, (value) => readNumber(value, "y") - VALUE_HEIGHT);
  const missing = titleBottom - Math.min(titleBottom, ...valueTops);

  svg.querySelector(".chart-title")?.setAttribute("transform", `translate(0, ${-missing})`);
  extendTop(svg, missing);
}

/** Mermaid centers the title on the y of its translate transform. */
function readTitleBottom(svg: SVGSVGElement): number {
  const title = svg.querySelector<SVGElement>(".chart-title text");
  if (title === null) {
    return 0;
  }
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
