import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { createDiagramModel, createUnknownElementMessage } from "../src/diagram-model.js";
import { loadResolvedTour } from "../src/index.js";

const CONTEXT = { sourcePath: "./pie.tour.yaml" } as never;
const FIXTURE = resolve(process.cwd(), "../web-player/test/fixtures/pie/ticket-mix.tour.yaml");

describe("pie diagram model", () => {
  it("uses each visible category label as the focus key and keeps its value", async () => {
    const tour = await loadResolvedTour(FIXTURE);

    expect(tour.diagram.type).toBe("pie");
    expect(tour.diagram.elements).toEqual([
      { id: "Billing", kind: "node", label: "Billing", data: { value: 30 } },
      { id: "Sign-in", kind: "node", label: "Sign-in", data: { value: 45.5 } },
      { id: "Say hi", kind: "node", label: 'Say "hi"', data: { value: 24 } },
      { id: "Spam", kind: "node", label: "Spam", data: { value: 0.5 } }
    ]);
    expect(tour.steps[2]?.text).toBe("Billing and Spam come next.");
    expect(tour.diagram.source).toContain("textPosition: 0.6");
  });

  it("reads a slice that shares the header line and ignores titles that look like slices", () => {
    expect(readIds('pie showData "A" : 10\n"B": 0')).toEqual(["A", "B"]);
    expect(readIds('pie title "A" : 10\n"B" : 2')).toEqual(["B"]);
  });

  it("disambiguates labels that differ only in quotes or line breaks", () => {
    expect(readIds('pie\n"a\\"b" : 1\n"ab" : 2\n"Al\npha" : 3\r\n"Beta" : 4')).toEqual(["ab", "ab-2", "Al pha", "Beta"]);
  });

  it("decodes Mermaid entities and keeps unknown ones", () => {
    const { elements } = createDiagramModel('pie\n"R#amp;D" : 5\n"C#35;" : 3\n"5#quot; x" : 2\n"#nope;" : 1', CONTEXT);

    expect(elements.map(({ id }) => id)).toEqual(["R&D", "C#", "5 x", "#nope;"]);
    expect(elements.map(({ label }) => label)).toEqual(["R&D", "C#", '5" x', "#nope;"]);
  });

  it("names the expected key when a reference is unknown", () => {
    const message = createUnknownElementMessage({
      context: CONTEXT,
      diagramType: "pie",
      elementId: "Refunds",
      kind: "focus",
      stepIndex: 2
    });

    expect(message).toContain('step 2 focus references unknown Mermaid pie slice label "Refunds"');
  });
});

function readIds(source: string): string[] {
  return createDiagramModel(source, CONTEXT).elements.map(({ id }) => id);
}
