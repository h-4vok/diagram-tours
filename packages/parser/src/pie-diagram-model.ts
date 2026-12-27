import type { DiagramElement } from "@diagram-tour/core";

import { readChartLabelKey, readChartLines } from "./chart-source.js";
import type { DiagramModel } from "./parser-contracts.js";

const SLICE_PATTERN =
  /^\s*(?:pie\b\s*(?:showData\b\s*)?)?("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*:\s*(\d+(?:\.\d+)?)\s*(?:%%.*)?$/u;

export function createPieDiagramModel(source: string): DiagramModel {
  const slices = new Map<string, DiagramElement>();
  readChartLines(source).forEach((line) => registerPieSlice(line, slices));

  return { elements: [...slices.values()], renderSource: source, type: "pie" };
}

function registerPieSlice(line: string, slices: Map<string, DiagramElement>): void {
  const match = SLICE_PATTERN.exec(line);
  if (match === null) {
    return;
  }
  const label = match[1]!.slice(1, -1).replace(/\\(.)/gu, "$1").trim();
  // Mermaid draws only the first slice of a repeated label, so later ones have no target.
  if (!slices.has(label)) {
    slices.set(label, { id: readChartLabelKey(label), kind: "node", label, data: { value: Number(match[2]) } });
  }
}
