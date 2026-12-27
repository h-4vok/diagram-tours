import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { createDiagramModel, createUnknownElementMessage } from "../src/diagram-model.js";
import { loadResolvedTour } from "../src/index.js";

const FIXTURE = resolve(process.cwd(), "../web-player/test/fixtures/quadrant/vendor-review.tour.yaml");

describe("quadrant diagram model", () => {
  it("targets labeled quadrants and every point with its position", async () => {
    const tour = await loadResolvedTour(FIXTURE);

    expect(tour.diagram.type).toBe("quadrantChart");
    expect(tour.diagram.elements).toEqual([
      { id: "quadrant-2", kind: "group", label: "Keep" },
      { id: "quadrant-4", kind: "group", label: "Replace; soon" },
      { id: "Acme CRM", kind: "node", label: "Acme CRM", data: { quadrant: 2, x: 0.3, y: 0.6 } },
      { id: "Mail: relay", kind: "node", label: "Mail: relay", data: { quadrant: 1, x: 1, y: 0.5 } },
      { id: "Acme CRM-2", kind: "node", label: "Acme CRM", data: { quadrant: 3, x: 0.2, y: 0.1 } },
      { id: "Legacy fax", kind: "node", label: "Legacy fax", data: { quadrant: 4, x: 0.9, y: 0 } }
    ]);
    expect(tour.steps[2]?.text).toBe("Replace; soon is where Legacy fax sits.");
    expect(tour.diagram.source).toContain("radius: 12, color: #b3361f");
  });

  it("reads a point that shares the header line", () => {
    const { elements } = createDiagramModel("quadrantChart A: [0, 0.2]", {} as never);

    expect(elements.map(({ id }) => id)).toEqual(["A"]);
  });

  it("reads points that span lines and ignores titles that look like points", () => {
    expect(readLabels("quadrantChart\ntitle T: [0.1, 0.2]\nAlpha:\n[0.3,\r\n 0.6\n]\n\"Be\nta\": [0.1,0.2]")).toEqual(["Alpha", "Be ta"]);
  });

  it("drops trailing comments but keeps %% inside quotes", () => {
    expect(readLabels('quadrantChart\nquadrant-1 Plan %% owner: PMO; B: [0, 0]\nquadrant-2 "50%% off" %% note\n"5%% A": [0,0] %% x'))
      .toEqual(["Plan", "50%% off", "5%% A"]);
  });

  it("ends a title at its line and keeps titles and brackets inside quotes", () => {
    expect(readLabels('quadrantChart\nA: [0, 0]; title T; B: [0, 0]\n"Cost:[EUR]": [0.3, 0.6]\n"C:[0, 1]": [0.3, 0.6]\n"a; title b": [0, 0]'))
      .toEqual(["A", "Cost:[EUR]", "C:[0, 1]", "a; title b"]);
  });

  it("decodes Mermaid entities", () => {
    expect(readLabels('quadrantChart\nquadrant-1 "A#35;b"\n"R#amp;D": [0, 0]')).toEqual(["A#b", "R&D"]);
  });

  it("names the expected keys when a reference is unknown", () => {
    const message = createUnknownElementMessage({
      context: { sourcePath: "./quadrant.tour.yaml" } as never,
      diagramType: "quadrantChart",
      elementId: "x-axis",
      kind: "text",
      stepIndex: 1
    });

    expect(message).toContain('unknown Mermaid quadrant chart point label or quadrant-<1-4> key "x-axis"');
  });
});

function readLabels(source: string): string[] {
  return createDiagramModel(source, {} as never).elements.map(({ label }) => label);
}
