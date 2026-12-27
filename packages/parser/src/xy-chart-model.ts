import type { DiagramElement } from "@diagram-tour/core";

import { createChartKey, readChartLabel, readChartStatements } from "./chart-source.js";
import type { DiagramModel } from "./parser-contracts.js";

const TITLE_SOURCE = String.raw`((?:"[^"]*"|[^"[])*)`;
const NUMBER_SOURCE = String.raw`([+-]?(?:\d+(?:\.\d+)?|\.\d+))`;
const BAND_AXIS_PATTERN = new RegExp(String.raw`^\s*x-axis\b${TITLE_SOURCE}\[(.*)\]`, "isu");
const RANGE_AXIS_PATTERN = new RegExp(String.raw`^\s*x-axis\b.*?${NUMBER_SOURCE}\s*-->\s*${NUMBER_SOURCE}`, "iu");
const SERIES_PATTERN = new RegExp(String.raw`^\s*(bar|line)\b${TITLE_SOURCE}\[([^\]]*)\]`, "iu");

type XValueReader = (count: number) => string[];

type XyChartState = {
  elements: DiagramElement[];
  readXValues: XValueReader | null;
  seriesCount: number;
  usedIds: Set<string>;
};

type XySeries = { id: string; key: string; name: string; values: number[] };

export function createXyChartModel(source: string): DiagramModel {
  const state: XyChartState = { elements: [], readXValues: null, seriesCount: 0, usedIds: new Set() };
  readChartStatements(source, "xychart").forEach((statement) => {
    readXAxis(statement, state);
    readSeries(statement, state);
  });

  return { elements: state.elements, renderSource: source, type: "xychart" };
}

function readXAxis(statement: string, state: XyChartState): void {
  const band = BAND_AXIS_PATTERN.exec(statement);
  if (band !== null) {
    const categories = readCategories(band[2]!);
    state.readXValues = () => categories;
    return;
  }
  const range = RANGE_AXIS_PATTERN.exec(statement);
  if (range !== null) {
    state.readXValues = createRangeReader(Number(range[1]), Number(range[2]));
  }
}

function readCategories(source: string): string[] {
  return (source.match(/"[^"]*"|[^,"]+/gu) ?? []).map(readCategory).filter((category) => category !== "");
}

/** Mermaid drops the spaces of an unquoted category, so `Q1 2025` is drawn as `Q12025`. */
function readCategory(value: string): string {
  return value.startsWith('"') ? readText(value) : value.replace(/\s+/gu, "");
}

/** Repeats Mermaid's loop, whose rounding drift can leave the last value undrawn. */
function createRangeReader(min: number, max: number): XValueReader {
  return (count) => {
    const step = (max - min) / (count - 1);
    const xValues: string[] = [];
    for (let x = min; x <= max && xValues.length < count; x += step) {
      xValues.push(String(Number(x.toFixed(4))));
    }
    return xValues;
  };
}

function readSeries(statement: string, state: XyChartState): void {
  const match = SERIES_PATTERN.exec(statement);
  if (match === null) {
    return;
  }
  const values = match[3]!.split(",").map(Number);
  // Without an x-axis, Mermaid numbers the positions of the first series and keeps that range.
  state.readXValues ??= createRangeReader(1, values.length);
  const series = registerSeries(match[1]!.toLowerCase(), readText(match[2]!), state);
  registerPoints({ ...series, values }, state.readXValues(values.length), state);
}

function registerSeries(type: string, title: string, state: XyChartState): Omit<XySeries, "values"> {
  const order = state.seriesCount;
  state.seriesCount += 1;
  const name = title || createSeriesName(type, order);
  const id = createChartKey(`series-${slug(name)}`, state.usedIds);
  state.elements.push({ id, kind: "group", label: name, renderOrder: order, ...(title && { renderLabel: title }) });

  return { id, key: id.slice("series-".length), name };
}

function createSeriesName(type: string, order: number): string {
  return `${type === "bar" ? "Bars" : "Line"} ${order + 1}`;
}

function registerPoints(series: XySeries, xValues: string[], state: XyChartState): void {
  xValues.slice(0, series.values.length).forEach((x, index) => {
    state.elements.push({
      id: createChartKey(`point-${series.key}-${slug(x)}`, state.usedIds),
      kind: "node",
      label: `${series.name} ${x}`,
      renderOrder: index,
      renderParentId: series.id,
      data: { series: series.name, x, y: series.values[index]! }
    });
  });
}

function readText(value: string): string {
  return readChartLabel(value.trim().replace(/^"`?|`?"$/gu, ""));
}

/** Letters and digits in lower kebab case. A leading minus sign stays distinct from a dash. */
function slug(value: string): string {
  return value.replace(/^-(?=\d)/u, "minus ").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/gu, "");
}
