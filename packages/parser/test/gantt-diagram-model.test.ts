import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { createDiagramModel, resolveLoadedTour } from "../src/diagram-model.js";
import { createGanttDiagramModel } from "../src/gantt-diagram-model.js";
import { loadResolvedTour } from "../src/index.js";
import { createTourContext } from "../src/tour-context.js";

const FIXTURE = resolve(process.cwd(), "../web-player/test/fixtures/gantt/release-schedule.tour.yaml");

describe("Gantt model", () => {
  it("keys tasks by source ID or section and label, and preserves the source", async () => {
    const tour = await loadResolvedTour(FIXTURE);

    expect(tour.diagram.type).toBe("gantt");
    expect(tour.diagram.source).toContain("click rollout href");
    expect(tour.diagram.elements).toEqual([
      { id: "kickoff", kind: "node", label: "Kickoff", renderId: "kickoff" },
      {
        id: "section-build",
        kind: "group",
        label: "Build",
        renderMemberIds: ["api", "task-build-review", "task-build-review-2"],
        renderOrder: 1
      },
      { id: "api", kind: "node", label: "API", renderId: "api" },
      { id: "task-build-review", kind: "node", label: "Review", renderId: "task1" },
      { id: "task-build-review-2", kind: "node", label: "Review", renderId: "task2" },
      {
        id: "section-release",
        kind: "group",
        label: "Release",
        renderMemberIds: ["task-release-review", "rollout", "deadline"],
        renderOrder: 2
      },
      { id: "task-release-review", kind: "node", label: "Review", renderId: "task3" },
      { id: "rollout", kind: "node", label: "Rollout", renderId: "rollout" },
      { id: "deadline", kind: "node", label: "Contract deadline", renderId: "deadline" }
    ]);
    expect(tour.steps[2].text).toBe("The second Review in Build and the one in Release share a label.");
  });

  it("ignores settings, metadata, and sections without tasks", () => {
    const model = createGanttDiagramModel([
      "---",
      "config:",
      "  theme: base",
      "---",
      "gantt",
      "  accTitle: Schedule",
      "  accDescr {",
      "    Looks like a task: 1d",
      "  }",
      "  title Plan: the short version",
      "  dateFormat HH:mm",
      "  axisFormat %H:%M",
      "  tickInterval 1day",
      "  todayMarker stroke:red",
      "  weekday monday",
      "  weekend friday",
      "  inclusiveEndDates",
      "  section Empty",
      "  section Work",
      "  not a task",
      "  Weekend cover: 1d"
    ].join("\r\n"));

    expect(model.elements.map(({ id }) => id)).toEqual(["section-work", "task-work-weekend-cover"]);
  });

  it("reads # as text and decodes entities in names and IDs", () => {
    const model = createGanttDiagramModel([
      "gantt",
      "section C# #amp; Go",
      "#1 launch :2024-01-02, 3d",
      "#2 launch :l2, 2024-01-03, 3d",
      "#quot;Go#quot; live :2024-01-04, 3d"
    ].join("\n"));

    expect(model.elements.map(({ id, label, renderId }) => [id, label, renderId])).toEqual([
      ["section-c-go", "C# & Go", undefined],
      ["task-c-go-1-launch", "#1 launch", "task1"],
      ["l2", "#2 launch", "l2"],
      ["task-c-go-go-live", '"Go" live', "task2"]
    ]);
  });

  it("never gives an explicit ID to another target", () => {
    const model = createGanttDiagramModel([
      "gantt",
      "section Build",
      "API :1d",
      "Other :task-build-api, 2026-01-01, 1d",
      "Group :section-build, 2026-01-01, 1d",
      "Again :section-build, 2026-01-02, 1d"
    ].join("\n"));

    expect(model.elements.map(({ id }) => id)).toEqual([
      "section-build-3",
      "task-build-api-2",
      "task-build-api",
      "section-build",
      "section-build-2"
    ]);
  });

  it("follows Mermaid's title order for integer-like section names", () => {
    const model = createGanttDiagramModel("gantt\nsection Plan\nA :1d\nsection 2026\nB :1d");

    expect(model.elements.filter(({ kind }) => kind === "group").map(({ id, renderOrder }) => [id, renderOrder])).toEqual([
      ["section-plan", 1],
      ["section-2026", 0]
    ]);
  });

  it("explains unknown references", () => {
    const context = createTourContext("/tmp/plan.mmd");
    const diagramSource = "gantt\nA :a, 2026-01-01, 1d";

    expect(createDiagramModel(diagramSource, context).type).toBe("gantt");
    expect(() => resolveLoadedTour({
      context,
      diagramPath: "/tmp/plan.mmd",
      diagramSource,
      rawTour: { version: 1, title: "Plan", diagram: "plan.mmd", steps: [{ focus: ["b"], text: "B" }] }
    })).toThrow('references unknown Mermaid Gantt task ID, derived task key, or section key "b"');
  });
});
