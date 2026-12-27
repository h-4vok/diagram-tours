import { resolve } from "node:path";
import { loadResolvedTour } from "@diagram-tour/parser";
import { describe, expect, it } from "vitest";

import { createFocusGroup } from "../src/lib/focus-group";
import { applyFocusState } from "../src/lib/mermaid-diagram";
import { annotateQuadrantElements } from "../src/lib/mermaid/quadrant";

const FIXTURE = resolve(process.cwd(), "test/fixtures/quadrant/vendor-review.tour.yaml");

describe("quadrant diagram", () => {
  it("maps regions by quadrant number and points in Mermaid's reverse order", async () => {
    const { container } = await renderFixture();

    expect(readIds(container, ".quadrant")).toEqual([undefined, "quadrant-2", undefined, "quadrant-4"]);
    expect(readIds(container, ".data-point")).toEqual(["Legacy fax", "Acme CRM-2", "Mail: relay", "Acme CRM"]);
    expect(container.querySelector<SVGElement>("#acme circle")?.style.fill).toBe("#b3361f");
  });

  it("moves focus between one point and a region with a point", async () => {
    const { container, tour } = await renderFixture();
    const focus = (step: number) => {
      applyFocusState({ container, focusGroup: createFocusGroup(tour.steps[step]!.focus.map(({ id }) => id)) });
      return Array.from(container.querySelectorAll<SVGElement>('g[data-focus-state="focused"]'), (element) => element.dataset.nodeId);
    };

    expect(focus(1)).toEqual(["Acme CRM"]);
    expect(focus(2)).toEqual(["quadrant-4", "Acme CRM-2"]);
    expect(focus(0)).toEqual([]);
  });

  it("highlights no point when the marks do not match the source", () => {
    const container = document.createElement("div");

    annotateQuadrantElements(container, [{ id: "A", kind: "node", label: "A" }]);

    expect(container.querySelector("[data-node-id]")).toBeNull();
  });
});

async function renderFixture() {
  const container = document.createElement("div");
  const tour = await loadResolvedTour(FIXTURE);
  const point = '<g class="data-point"><circle fill="#0b5cad"></circle><text></text></g>';
  container.innerHTML = `<svg><g>${'<g class="quadrant"><rect></rect><text></text></g>'.repeat(4)}</g>
    <g>${point.repeat(3)}<g class="data-point" id="acme"><circle fill="#b3361f"></circle><text></text></g></g></svg>`;
  annotateQuadrantElements(container, tour.diagram.elements);
  return { container, tour };
}

function readIds(container: HTMLElement, selector: string): Array<string | undefined> {
  return Array.from(container.querySelectorAll<SVGElement>(selector), (element) => element.dataset.nodeId);
}
