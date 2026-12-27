import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { createDiagramModel, resolveLoadedTour } from "../src/diagram-model.js";
import { loadResolvedTour } from "../src/index.js";
import { createJourneyDiagramModel } from "../src/journey-diagram-model.js";
import { createTourContext } from "../src/tour-context.js";

const FIXTURE = resolve(process.cwd(), "../web-player/test/fixtures/journey/support-call.tour.yaml");

describe("User journey model", () => {
  it("keys actors, sections, and actions in Mermaid's drawing order", async () => {
    const tour = await loadResolvedTour(FIXTURE);

    expect(tour.diagram.type).toBe("journey");
    expect(tour.diagram.elements).toEqual([
      {
        id: "actor-caller",
        kind: "participant",
        label: "Caller",
        renderMemberIds: [
          "action-find-the-number", "action-call-wait-in-queue", "action-call-wait-in-queue-2", "action-call-close-ticket"
        ],
        renderOrder: 0
      },
      {
        id: "actor-senior-technical-support-engineer-on-duty",
        kind: "participant",
        label: "Senior technical support engineer on duty",
        renderMemberIds: ["action-call-wait-in-queue-2"],
        renderOrder: 1
      },
      { id: "action-find-the-number", kind: "node", label: "Find the number" },
      {
        id: "section-call",
        kind: "group",
        label: "Call",
        renderMemberIds: ["action-call-wait-in-queue", "action-call-wait-in-queue-2"]
      },
      { id: "action-call-wait-in-queue", kind: "node", label: "Wait in queue" },
      { id: "action-call-wait-in-queue-2", kind: "node", label: "Wait in queue" },
      {
        id: "section-follow-up",
        kind: "group",
        label: "Follow-up",
        renderMemberIds: ["action-follow-up-send-summary"]
      },
      { id: "action-follow-up-send-summary", kind: "node", label: "Send summary" },
      { id: "section-call-2", kind: "group", label: "Call", renderMemberIds: ["action-call-close-ticket"] },
      { id: "action-call-close-ticket", kind: "node", label: "Close ticket" }
    ]);
    expect(tour.steps[2].text).toBe("Call comes back at the end.");
  });

  it("skips empty sections, unreadable lines, and empty actor names without shifting legend positions", () => {
    const model = createJourneyDiagramModel([
      "journey",
      "section Empty",
      "section Buy",
      "Pay: 3: Zoe, , Ana",
      "no score here"
    ].join("\n"));

    expect(model.elements.map(({ id, renderOrder }) => [id, renderOrder])).toEqual([
      ["actor-ana", 1],
      ["actor-zoe", 2],
      ["section-buy", undefined],
      ["action-buy-pay", undefined]
    ]);
  });

  it("ends a section name at # and decodes entities", () => {
    const model = createJourneyDiagramModel([
      "journey",
      "section Back # note",
      "Read #quot;Terms#quot;: 3: R#amp;D",
      "# Skipped: 1: Me"
    ].join("\n"));

    expect(model.elements.map(({ id, label }) => [id, label])).toEqual([
      ["actor-r-d", "R&D"],
      ["section-back", "Back"],
      ["action-back-read-terms", 'Read "Terms"']
    ]);
  });

  it("explains unknown references", () => {
    const context = createTourContext("/tmp/buy.mmd");
    const diagramSource = "journey\nPay: 3: Ana";

    expect(createDiagramModel(diagramSource, context).type).toBe("journey");
    expect(() => resolveLoadedTour({
      context,
      diagramPath: "/tmp/buy.mmd",
      diagramSource,
      rawTour: { version: 1, title: "Buy", diagram: "buy.mmd", steps: [{ focus: ["Pay"], text: "Start" }] }
    })).toThrow('references unknown Mermaid journey actor, section, or action key "Pay"');
  });
});
