import { resolve } from "node:path";
import { loadResolvedTour } from "@diagram-tour/parser";
import { describe, expect, it } from "vitest";

import { createFocusGroup } from "../src/lib/focus-group";
import { applyFocusState } from "../src/lib/mermaid-diagram";
import { annotatePieElements } from "../src/lib/mermaid/pie";

const FIXTURE = resolve(process.cwd(), "test/fixtures/pie/ticket-mix.tour.yaml");

describe("pie diagram", () => {
  it("maps arcs by size and legend entries by source order", async () => {
    const container = await renderFixture();

    expect(readIds(container, ".legend")).toEqual(["Billing", "Sign-in", "Say hi", "Spam"]);
    expect(readIds(container, ".pieCircle")).toEqual(["Sign-in", "Billing", "Say hi"]);
    expect(readIds(container, ".slice")).toEqual(["Sign-in", "Billing", "Say hi"]);
    expect(container.querySelector<SVGElement>(".pieCircle")?.style.fill).toBe("red");
  });

  it("moves focus between slices, including one Mermaid only lists in the legend", async () => {
    const container = await renderFixture();
    const tour = await loadResolvedTour(FIXTURE);
    const focus = (step: number) => {
      applyFocusState({ container, focusGroup: createFocusGroup(tour.steps[step]!.focus.map(({ id }) => id)) });
      return Array.from(container.querySelectorAll('[data-focus-state="focused"]'), (element) =>
        `${element.getAttribute("class")}:${(element as SVGElement).dataset.nodeId}`
      );
    };

    expect(focus(0)).toEqual([]);
    expect(focus(1)).toEqual(["pieCircle:Sign-in", "slice:Sign-in", "legend:Sign-in"]);
    expect(focus(2)).toEqual(["pieCircle:Billing", "slice:Billing", "legend:Billing", "legend:Spam"]);
  });

  it("drops a percentage that is wider than its slice", () => {
    const container = document.createElement("div");
    const slice = '<path class="pieCircle" fill="red"></path>';
    container.innerHTML = `<svg>${slice.repeat(2)}<text class="slice">97%</text><text class="slice">3%</text>${'<g class="legend"></g>'.repeat(2)}</svg>`;

    annotatePieElements(container, [
      { id: "Thin", kind: "node", label: "Thin", data: { value: 3 } },
      { id: "Wide", kind: "node", label: "Wide", data: { value: 97 } }
    ]);

    expect(readIds(container, ".pieCircle")).toEqual(["Wide", "Thin"]);
    expect(container.querySelector("text")?.textContent).toBe("97%");
    expect(container.querySelectorAll("text")).toHaveLength(1);
  });

  it("highlights nothing when the marks do not match the source", () => {
    const container = document.createElement("div");

    annotatePieElements(container, [{ id: "A", kind: "node", label: "A", data: { value: 99 } }, { id: "B", kind: "node", label: "B", data: { value: 1 } }]);

    expect(container.querySelector("[data-node-id]")).toBeNull();
  });
});

async function renderFixture(): Promise<HTMLElement> {
  const container = document.createElement("div");
  const arcs = ["red", "blue", "green"].map((fill) => `<path class="pieCircle" fill="${fill}"></path>`);
  const legend = '<g class="legend"><rect></rect><text></text></g>'.repeat(4);
  container.innerHTML = `<svg>${arcs.join("")}${'<text class="slice"></text>'.repeat(3)}${legend}</svg>`;
  annotatePieElements(container, (await loadResolvedTour(FIXTURE)).diagram.elements);
  return container;
}

function readIds(container: HTMLElement, selector: string): Array<string | undefined> {
  return Array.from(container.querySelectorAll<SVGElement>(selector), (element) => element.dataset.nodeId);
}
