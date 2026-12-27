import { resolve } from "node:path";

import type { DiagramElement } from "@diagram-tour/core";
import { loadResolvedTour } from "@diagram-tour/parser";
import { describe, expect, it } from "vitest";

import { createFocusGroup } from "../src/lib/focus-group";
import { applyFocusState } from "../src/lib/mermaid-diagram";
import { annotateJourneyElements } from "../src/lib/mermaid/journey";

describe("User journey annotation", () => {
  it("maps sections, actions, and every wrapped line of an actor name", async () => {
    const container = await createJourney();

    expect(readIds(container, "g[data-node-id]")).toEqual([
      "section-call", "section-follow-up", "section-call-2",
      "action-find-the-number", "action-call-wait-in-queue", "action-call-wait-in-queue-2",
      "action-follow-up-send-summary", "action-call-close-ticket"
    ]);
    expect(readIds(container, "text.legend")).toEqual([
      "actor-caller",
      "actor-senior-technical-support-engineer-on-duty",
      "actor-senior-technical-support-engineer-on-duty"
    ]);
  });

  it.each([
    ["section", '<g><rect class="journey-section"></rect></g>'],
    ["action", '<g><rect class="task"></rect></g>'],
    ["actor", '<circle class="actor-2"></circle>']
  ])("marks nothing when Mermaid draws another %s", async (_, extraShape) => {
    const container = await createJourney(extraShape);

    expect(container.querySelectorAll("[data-node-id]")).toHaveLength(0);
  });

  it("repeats the chart colors from the ninth actor", async () => {
    const container = await createJourney('<circle class="actor-7"></circle><circle class="actor-8"></circle>');

    expect(readActorColor(container, 7)).toBe("var(--chart-8)");
    expect(readActorColor(container, 8)).toBe(readActorColor(container, 0));
  });

  it("marks the actions and dots of a focused actor as context", async () => {
    const container = await createJourney();

    applyFocusState({ container, focusGroup: createFocusGroup(["actor-senior-technical-support-engineer-on-duty"]) });

    expect(readIds(container, "g[data-focus-context]")).toEqual(["action-call-wait-in-queue-2"]);
    expect(container.querySelectorAll("g > circle[data-focus-context]")).toHaveLength(1);
    expect(container.querySelectorAll('[data-focus-state="focused"]')).toHaveLength(3);
  });

  it("marks only the actions of the focused occurrence of a section", async () => {
    const container = await createJourney();

    applyFocusState({ container, focusGroup: createFocusGroup(["section-call-2"]) });

    expect(readIds(container, '[data-focus-state="focused"]')).toEqual(["section-call-2"]);
    expect(readIds(container, "[data-focus-context]")).toEqual(["action-call-close-ticket"]);
  });
});

/** Mirrors Mermaid 11.13: legend first, then cards, with actor dots inside the action groups. */
async function createJourney(extraShape = ""): Promise<HTMLElement> {
  const { diagram: { elements } } = await loadResolvedTour(
    resolve(process.cwd(), "test/fixtures/journey/support-call.tour.yaml")
  );
  const container = document.createElement("div");
  container.innerHTML = `<svg>
    <circle class="actor-0"></circle><text class="legend">Caller</text>
    <circle class="actor-1"></circle><text class="legend">Senior technical</text><text class="legend">engineer</text>
    ${readKind(elements, "group").map(() => '<g><rect class="journey-section"></rect></g>').join("")}
    ${readKind(elements, "node").map(({ id }) => `<g><rect class="task"></rect>${createDots(elements, id)}</g>`).join("")}
    ${extraShape}
  </svg>`;
  annotateJourneyElements(container, elements);
  return container;
}

function createDots(elements: DiagramElement[], actionId: string): string {
  return readKind(elements, "participant")
    .filter(({ renderMemberIds }) => renderMemberIds!.includes(actionId))
    .map(({ renderOrder }) => `<circle class="actor-${renderOrder}"></circle>`)
    .join("");
}

function readKind(elements: DiagramElement[], kind: DiagramElement["kind"]): DiagramElement[] {
  return elements.filter((element) => element.kind === kind);
}

function readActorColor(container: HTMLElement, position: number): string {
  return container.querySelector<SVGElement>(`.actor-${position}`)?.style.getPropertyValue("--journey-actor-fill") ?? "";
}

function readIds(container: HTMLElement, selector: string): Array<string | undefined> {
  return Array.from(container.querySelectorAll<SVGElement>(selector), ({ dataset }) => dataset.nodeId);
}
