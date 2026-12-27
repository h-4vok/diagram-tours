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
