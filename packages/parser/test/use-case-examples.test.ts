import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { loadResolvedTour } from "../src/authored-tour-loader.js";
import { createFlowchartDiagramModel } from "../src/flowchart-diagram-model.js";
import { EXAMPLES_ROOT } from "./parser-test-support.js";

const FIXTURES_ROOT = resolve(EXAMPLES_ROOT, "../packages/web-player/test/fixtures");

describe("use case tours", () => {
  it("resolves actors, use cases, boundary, and associations", async () => {
    const tour = await loadResolvedTour(resolve(FIXTURES_ROOT, "use-case/support-desk.tour.yaml"));

    expect(tour.diagram.type).toBe("flowchart");
    expect(tour.steps.map(({ text }) => text)).toEqual([
      "Customer and Agent stay outside Support Desk.",
      "Customer → Raise ticket",
      "Resolve ticket includes Raise ticket."
    ]);
  });

  it("loads the example with every authored focus key", async () => {
    const tour = await loadResolvedTour(resolve(EXAMPLES_ROOT, "use-case/expense-claims.tour.yaml"));

    expect(tour.steps).toHaveLength(8);
  });

  it("cleans quotes, line breaks, and icon tokens from labels", () => {
    const { elements } = createFlowchartDiagramModel(
      "flowchart LR\n a[\"fa:fa-user Ada\"] -->|one<br/>two| b[fa:fa-user]"
    );

    expect(elements.map(({ id, label }) => [id, label])).toEqual([
      ["a", "Ada"], ["b", "b"], ["transition-a-to-b-one-two", "Ada → b: one two"]
    ]);
  });
});
