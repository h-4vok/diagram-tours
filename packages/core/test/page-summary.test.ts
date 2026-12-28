import { describe, expect, it } from "vitest";

import { summarizeCollection, summarizeTour, type ResolvedDiagramTour } from "../src/index";

describe("page summaries", () => {
  it("describes a tour by its title, its first step and its length", () => {
    expect(summarizeTour(createTour("Cloud `spend`", ["Finance asked<br/>for a\n `10%` cut.", "Next."]))).toEqual({
      description: "Finance asked for a 10% cut. Guided tour, 2 steps.",
      title: "Cloud spend"
    });
    expect(summarizeTour(createTour("One", ["Only."])).description).toBe("Only. Guided tour, 1 step.");
  });

  it("cuts a long first step between words, never inside an emoji", () => {
    const { description } = summarizeTour(createTour("Long", [`${"palabra, ".repeat(17)}🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀 end`]));

    expect(description).toBe(`${"palabra, ".repeat(17).slice(0, -2)}… Guided tour, 1 step.`);
  });

  it("describes a site by its tours, and a site with one tour as that tour", () => {
    const entries = ["First", "Second"].map(createEntry);

    expect(summarizeCollection(entries)).toEqual({
      description: "2 guided tours: First, Second",
      title: "Diagram Tours"
    });
    expect(summarizeCollection(entries.slice(0, 1)).title).toBe("First");
    expect(summarizeCollection([]).description).toBe("Guided tours over Mermaid diagrams.");
  });
});

function createEntry(title: string) {
  return { slug: title, sourcePath: `${title}.mmd`, title, tour: createTour(title, ["Start."]) };
}

function createTour(title: string, texts: string[]): ResolvedDiagramTour {
  return {
    diagram: { elements: [], path: "flow.mmd", source: "flowchart LR", type: "flowchart" },
    sourceKind: "authored",
    steps: texts.map((text, index) => ({ focus: [], index: index + 1, text })),
    title,
    version: 1
  };
}
