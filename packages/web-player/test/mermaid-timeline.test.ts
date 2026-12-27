import { resolve } from "node:path";

import type { DiagramElement } from "@diagram-tour/core";
import { loadResolvedTour } from "@diagram-tour/parser";
import { describe, expect, it } from "vitest";

import { createFocusGroup } from "../src/lib/focus-group";
import { applyFocusState } from "../src/lib/mermaid-diagram";
import { annotateTimelineElements } from "../src/lib/mermaid/timeline";

describe("Timeline annotation", () => {
  it("maps every example card in drawing order and leaves the axis alone", async () => {
    const { container, elements } = await createTimeline("../../examples/timeline/open-banking-rollout.tour.yaml");

    expect(Array.from(container.querySelectorAll<SVGElement>(".timeline-node"), ({ dataset }) => dataset.nodeId))
      .toEqual(elements.map(({ id }) => id));
    expect(container.querySelectorAll(".lineWrapper [data-node-id], .lineWrapper[data-node-id]")).toHaveLength(0);
  });

  it("marks nothing when the cards differ from the parsed targets", async () => {
    const { container, elements } = await createTimeline("test/fixtures/timeline/incident-day.tour.yaml", "<g class='timeline-node'></g>");

    expect(elements.length).toBeGreaterThan(0);
    expect(container.querySelectorAll("[data-node-id]")).toHaveLength(0);
  });

  it("marks the date of a focused event as context", async () => {
    const { container } = await createTimeline("test/fixtures/timeline/incident-day.tour.yaml");

    applyFocusState({ container, focusGroup: createFocusGroup(["event-09h30-alert-fires-2"]) });

    expect(readIds(container, '[data-focus-state="focused"]')).toEqual(["event-09h30-alert-fires-2"]);
    expect(readIds(container, "[data-focus-context]")).toEqual(["period-09h30"]);
  });

  it("marks the events of a focused period and clears them in the overview", async () => {
    const { container } = await createTimeline("test/fixtures/timeline/incident-day.tour.yaml");

    applyFocusState({ container, focusGroup: createFocusGroup(["period-09h30"]) });
    expect(readIds(container, "[data-focus-context]")).toEqual([
      "event-09h30-alert-fires", "event-09h30-alert-fires-2", "event-09h30-on-call-engineer-joins-at-09-45"
    ]);

    applyFocusState({ container, focusGroup: createFocusGroup([]) });
    expect(readIds(container, "[data-focus-context], [data-focus-state]")).toEqual([]);
  });

  it("marks all cards of a focused section", async () => {
    const { container } = await createTimeline("../../examples/timeline/open-banking-rollout.tour.yaml");

    applyFocusState({ container, focusGroup: createFocusGroup(["section-compliance"]) });

    expect(readIds(container, "[data-focus-context]")).toEqual([
      "period-compliance-2023-q2",
      "event-compliance-2023-q2-gap-analysis",
      "event-compliance-2023-q2-regulator-briefing",
      "period-compliance-2023-q4",
      "event-compliance-2023-q4-consent-model-approved"
    ]);
  });
});

async function createTimeline(tourPath: string, extraCard = ""): Promise<{ container: HTMLElement; elements: DiagramElement[] }> {
  const { diagram: { elements } } = await loadResolvedTour(resolve(process.cwd(), tourPath));
  const container = document.createElement("div");
  container.innerHTML = [
    "<svg>",
    ...elements.map(({ label }) => `<g><g class="timeline-node"><path></path><text>${label}</text></g></g>`),
    extraCard,
    '<g class="lineWrapper"><line></line></g></svg>'
  ].join("");
  annotateTimelineElements(container, elements);
  return { container, elements };
}

function readIds(container: HTMLElement, selector: string): Array<string | undefined> {
  return Array.from(container.querySelectorAll<SVGElement>(selector), ({ dataset }) => dataset.nodeId);
}
