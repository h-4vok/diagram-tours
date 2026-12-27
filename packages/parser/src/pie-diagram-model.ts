import type { DiagramElement } from "@diagram-tour/core";

import { createChartKey, readChartLabel, readChartLabelKey, readChartSource } from "./chart-source.js";
import type { DiagramModel } from "./parser-contracts.js";

const SLICE_PATTERN =
  /^[ \t]*(?:pie\b\s*(?:showData\b\s*)?)?("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')[ \t]*:[ \t]*(\d+(?:\.\d+)?)[ \t]*(?:%%.*)?$/gmu;

export function createPieDiagramModel(source: string): DiagramModel {
  const values = new Map<string, number>();
  Array.from(readChartSource(source).matchAll(SLICE_PATTERN)).forEach((match) => {
    const label = match[1]!.slice(1, -1).replace(/\\(.)/gu, "$1").trim();
    // Mermaid draws only the first slice of a repeated label, so later ones have no target.
    if (!values.has(label)) {
      values.set(label, Number(match[2]));
    }
  });

  return { elements: createSlices(values), renderSource: source, type: "pie" };
}

function createSlices(values: Map<string, number>): DiagramElement[] {
  const usedIds = new Set<string>();

  return Array.from(values, ([source, value]) => {
    const label = readChartLabel(source);
    return { id: createChartKey(readChartLabelKey(label), usedIds), kind: "node", label, data: { value } };
  });
}
