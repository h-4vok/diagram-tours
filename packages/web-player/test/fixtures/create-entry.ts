import type { DiagramType, ResolvedDiagramTourCollectionEntry } from "@diagram-tour/core";

const DEFAULTS = {
  elements: [],
  steps: [{ text: "One" }, { text: "Two" }, { text: "Three" }],
  type: "flowchart" as const
};

export function createEntry(options: {
  elements?: string[];
  slug: string;
  sourcePath?: string;
  steps?: Array<{ focus?: string[]; text: string }>;
  title?: string;
  type?: DiagramType;
}): ResolvedDiagramTourCollectionEntry {
  const { elements, slug, sourcePath, steps, title, type } = {
    ...DEFAULTS,
    sourcePath: `${options.slug}.tour.yaml`,
    title: options.slug,
    ...options
  };

  return {
    slug,
    sourcePath,
    title,
    tour: {
      diagram: {
        elements: elements.map(createElement),
        path: `./${slug}.mmd`,
        source: "",
        type
      },
      sourceKind: "authored",
      steps: steps.map((step: { focus?: string[]; text: string }, index) => ({
        focus: (step.focus ?? []).map(createElement),
        index: index + 1,
        text: step.text
      })),
      title,
      version: 1
    }
  };
}

function createElement(label: string): { id: string; kind: "node"; label: string } {
  return { id: label, kind: "node", label };
}
