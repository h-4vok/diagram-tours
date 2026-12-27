import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { createDiagramModel, createUnknownElementMessage } from "../src/diagram-model.js";
import { loadResolvedTour } from "../src/index.js";

const FIXTURE = resolve(process.cwd(), "../web-player/test/fixtures/xychart/server-load.tour.yaml");

describe("XY chart model", () => {
  it("targets every series and every drawn value", async () => {
    const tour = await loadResolvedTour(FIXTURE);

    expect(tour.diagram.type).toBe("xychart");
    expect(tour.diagram.elements.map(({ id }) => id)).toEqual([
      "series-cpu-peak",
      "point-cpu-peak-mon",
      "point-cpu-peak-tue-late",
      "point-cpu-peak-q12025",
      "point-cpu-peak-mon-2",
      "series-line-2",
      "point-line-2-mon",
      "point-line-2-tue-late",
      "point-line-2-q12025",
      "series-limite",
      "point-limite-mon",
      "point-limite-tue-late",
      "point-limite-q12025",
      "point-limite-mon-2"
    ]);
    expect(tour.steps[1]?.text).toBe("CPU: peak Mon is low.");
    expect(tour.steps[2]?.text).toBe("Límite and Line 2 Tue late.");
  });

  it("keeps the series, x value, and y value on each point", async () => {
    const { elements } = (await loadResolvedTour(FIXTURE)).diagram;

    expect(elements[0]).toEqual({
      id: "series-cpu-peak", kind: "group", label: "CPU: peak", renderLabel: "CPU: peak", renderOrder: 0
    });
    expect(elements[2]).toEqual({
      data: { series: "CPU: peak", x: "Tue late", y: 20.5 },
      id: "point-cpu-peak-tue-late",
      kind: "node",
      label: "CPU: peak Tue late",
      renderOrder: 1,
      renderParentId: "series-cpu-peak"
    });
    expect(elements[5]).toEqual({ id: "series-line-2", kind: "group", label: "Line 2", renderOrder: 1 });
  });

  it("derives x values from a numeric axis as Mermaid does", () => {
    expect(readPointIds("xychart-beta\nx-axis Offset -5 --> 5\nBAR a [1, 2, 3]\nbar b [4]")).toEqual([
      "point-a-minus-5", "point-a-0", "point-a-5", "point-b-minus-5"
    ]);
    expect(readPointIds("xychart-beta\nx-axis 0 --> 1\nline [1, 2, 3, 4]")).toEqual([
      "point-line-1-0", "point-line-1-0-3333", "point-line-1-0-6667", "point-line-1-1"
    ]);
  });

  it("gives no key to a last value that Mermaid's rounding drift leaves undrawn", () => {
    expect(readPointIds('xychart-beta\nx-axis 2020 --> 2025\nbar "s" [1,2,3,4]')).toEqual([
      "point-s-2020", "point-s-2021-6667", "point-s-2023-3333"
    ]);
    expect(readPointIds('xychart-beta\nx-axis "Load %" 0 --> 100\nline [1,2,3,4,5,6,7,8,9,10]')).toHaveLength(9);
    expect(readPointIds("xychart-beta\nx-axis 2020 --> 2025\nbar s [1,2,3,4,5,6]")).toHaveLength(6);
  });

  it("drops trailing comments but keeps %% inside quotes", () => {
    expect(readPointIds('xychart\nx-axis [Q1, "5%% x"] %% was [H1, H2]\nbar a [1, 2] %% x [4]')).toEqual([
      "point-a-q1", "point-a-5-x"
    ]);
  });

  it("reads statements that follow a title on its line", () => {
    expect(readPointIds('xychart-beta title "S; line [3]"; x-axis [a, b]; bar "s" [1, 2]')).toEqual(["point-s-a", "point-s-b"]);
    expect(readPointIds("xychart\ntitle S; bar s [1]\naccTitle: T; bar [9]")).toEqual(["point-s-1"]);
  });

  it("decodes Mermaid entities", () => {
    expect(readPointIds('xychart\nx-axis ["C#35;"]\nbar "s" [1]\nline "R#amp;D" [2]')).toEqual(["point-s-c", "point-r-d-c"]);
  });

  it("numbers positions from the first series when there is no x-axis", () => {
    expect(readPointIds("xychart-beta bar [1, 2, 3]\nline [1, 2]\nx-axis []")).toEqual([
      "point-bars-1-1", "point-bars-1-2", "point-bars-1-3", "point-line-2-1", "point-line-2-3"
    ]);
  });

  it("names the expected keys when a reference is unknown", () => {
    const message = createUnknownElementMessage({
      context: { sourcePath: "./load.tour.yaml" } as never,
      diagramType: "xychart",
      elementId: "May",
      kind: "focus",
      stepIndex: 1
    });

    expect(message).toContain('unknown Mermaid XY chart series-<name> or point-<series>-<x value> key "May"');
  });
});

function readPointIds(source: string): string[] {
  return createDiagramModel(source, {} as never).elements.filter(({ kind }) => kind === "node").map(({ id }) => id);
}
