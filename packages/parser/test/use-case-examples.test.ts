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

  it.each([
    ["a -->|one<br/>two| b", "transition-a-to-b-one-br-two", "a → b: one two"],
    ["a -->|fa:fa-check| b", "transition-a-to-b-fa-fa-check", "a → b"],
    ["a -->|'Yes' or 'No'| b", "transition-a-to-b-yes-or-no", "a → b: 'Yes' or 'No'"]
  ])("keys %s from the source text and cleans only the display label", (link, id, label) => {
    const { elements } = createFlowchartDiagramModel(`flowchart LR\n ${link}`);

    expect(elements.at(-1)).toMatchObject({ id, label });
  });

  it("keeps keys distinct for labels that display alike", () => {
    const { elements } = createFlowchartDiagramModel("flowchart LR\n a -->|one<br/>two| b\n a -->|one two| b");

    expect(elements.filter(({ kind }) => kind === "transition").map(({ id }) => id)).toEqual([
      "transition-a-to-b-one-br-two", "transition-a-to-b-one-two"
    ]);
  });

  it("cleans double quotes and icon tokens from node and boundary labels, keeping single quotes", () => {
    const { elements } = createFlowchartDiagramModel([
      "flowchart LR",
      "subgraph sys[\"Expense System\"]",
      "a[\"fa:fa-user Ada\"]",
      "end",
      "subgraph \"Claims<br/>Office\"",
      "b['Approved' or 'Rejected']",
      "c[fa:fa-user]",
      "end",
      "subgraph icon[fa:fa-user]",
      "end"
    ].join("\n"));

    expect(elements.map(({ id, label }) => [id, label])).toEqual([
      ["a", "Ada"], ["b", "'Approved' or 'Rejected'"], ["c", "c"], ["group-sys", "Expense System"], ["group-claims-br-office", "Claims Office"], ["group-icon", "group-icon"]
    ]);
  });
});
