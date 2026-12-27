import type { DiagramElement } from "@diagram-tour/core";

import { createChartKey, readChartLabel, readChartLabelKey, readChartStatements } from "./chart-source.js";
import type { DiagramModel } from "./parser-contracts.js";

const QUADRANT_PATTERN = /^\s*(quadrant-[1-4])\s*(.+?)\s*$/isu;
const POINT_PATTERN = /^\s*("[^"]*"|.+?)\s*(?::::\w+\s*)?:\s*\[\s*([01](?:\.\d+)?)\s*,\s*([01](?:\.\d+)?)\s*\]/su;

export function createQuadrantDiagramModel(source: string): DiagramModel {
  const statements = readChartStatements(source, "quadrantChart");
  const quadrants = readQuadrants(statements);
  const usedIds = new Set(quadrants.map(({ id }) => id));
  const points = statements.flatMap((statement) => readPoint(statement, usedIds));

  return { elements: [...quadrants, ...points], renderSource: source, type: "quadrantChart" };
}

/** A quadrant is a target only when the source names it. The last name wins, as in Mermaid. */
function readQuadrants(statements: string[]): DiagramElement[] {
  const quadrants = new Map<string, DiagramElement>();
  statements.forEach((statement) => {
    const match = QUADRANT_PATTERN.exec(statement);
    if (match !== null) {
      const id = match[1]!.toLowerCase();
      quadrants.set(id, { id, kind: "group", label: readText(match[2]!) });
    }
  });

  return [...quadrants.values()];
}

function readPoint(statement: string, usedIds: Set<string>): DiagramElement[] {
  const match = POINT_PATTERN.exec(statement);
  if (match === null) {
    return [];
  }
  const label = readText(match[1]!);
  const x = Number(match[2]);
  const y = Number(match[3]);

  return [{
    id: createChartKey(readChartLabelKey(label), usedIds),
    kind: "node",
    label,
    data: { quadrant: readQuadrantNumber(x, y), x, y }
  }];
}

/** Mermaid numbers quadrants counterclockwise from the top right. */
function readQuadrantNumber(x: number, y: number): number {
  const [right, left] = y >= 0.5 ? [1, 2] : [4, 3];

  return x >= 0.5 ? right : left;
}

function readText(value: string): string {
  return readChartLabel(value.replace(/^"`?|`?"$/gu, ""));
}
