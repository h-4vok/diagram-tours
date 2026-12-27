import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { createDiagramModel, resolveLoadedTour } from "../src/diagram-model.js";
import { loadResolvedTour } from "../src/index.js";
import { createTimelineDiagramModel } from "../src/timeline-diagram-model.js";
import { createTourContext } from "../src/tour-context.js";

const FIXTURE = resolve(process.cwd(), "../web-player/test/fixtures/timeline/incident-day.tour.yaml");

describe("Timeline model", () => {
  it("keys periods and events by date and label when there are no sections", async () => {
    const tour = await loadResolvedTour(FIXTURE);

    expect(tour.diagram.type).toBe("timeline");
    expect(tour.diagram.elements).toEqual([
      {
        id: "period-09h30",
        kind: "node",
        label: "09h30",
        renderMemberIds: ["event-09h30-alert-fires", "event-09h30-alert-fires-2", "event-09h30-on-call-engineer-joins-at-09-45"]
      },
      { id: "event-09h30-alert-fires", kind: "node", label: "09h30: Alert fires" },
      { id: "event-09h30-alert-fires-2", kind: "node", label: "09h30: Alert fires" },
      { id: "event-09h30-on-call-engineer-joins-at-09-45", kind: "node", label: "09h30: On-call engineer joins at 09:45" },
      { id: "period-10h15", kind: "node", label: "10h15", renderMemberIds: [] },
      {
        id: "period-11h00",
        kind: "node",
        label: "11h00",
        renderMemberIds: ["event-11h00-traffic-moved-to-backup-region"]
      },
      {
        id: "event-11h00-traffic-moved-to-backup-region",
        kind: "node",
        label: "11h00: Traffic moved to backup region"
      }
    ]);
    expect(tour.steps[1].text).toBe("The alert repeats: 09h30: Alert fires.");
  });

  it("groups periods by section in Mermaid's drawing order", () => {
    const model = createTimelineDiagramModel([
      "timeline",
      ": Event without a period",
      "2020 : Not drawn by Mermaid",
      "section Build",
      "2021 : Start",
      "section Empty",
      "section Run",
      "2022"
    ].join("\n"));

    expect(model.elements.map(({ id, kind }) => [id, kind])).toEqual([
      ["section-build", "group"],
      ["period-build-2021", "node"],
      ["event-build-2021-start", "node"],
      ["section-empty", "group"],
      ["section-run", "group"],
      ["period-run-2022", "node"]
    ]);
    expect(model.elements[0].renderMemberIds).toEqual(["period-build-2021", "event-build-2021-start"]);
  });

  it("reads # as a comment in periods only and decodes entities", () => {
    const model = createTimelineDiagramModel([
      "timeline",
      "section C# team",
      "# 2019 : comment",
      "C# release : done",
      "#35;1 plan : fix #2",
      "#quot;Launch#quot; : b"
    ].join("\n"));

    expect(model.elements.map(({ id, label }) => [id, label])).toEqual([
      ["section-c-team", "C# team"],
      ["period-c-team-c", "C"],
      ["period-c-team-1-plan", "#1 plan"],
      ["event-c-team-1-plan-fix-2", "#1 plan: fix #2"],
      ["period-c-team-launch", '"Launch"'],
      ["event-c-team-launch-b", '"Launch": b']
    ]);
  });

  it("gives text after a section name to the previous period, as Mermaid does", () => {
    const model = createTimelineDiagramModel([
      "timeline",
      "section Phase 1",
      "2024 : a",
      "section Phase 2: Build",
      "2025 : b",
      "section Phase 3: Test : Ship",
      "2026 : c",
      "section Phase 4#58; Run",
      "2027 : d"
    ].join("\n"));

    expect(model.elements.map(({ id, label }) => [id, label])).toEqual([
      ["section-phase-1", "Phase 1"],
      ["period-phase-1-2024", "2024"],
      ["event-phase-1-2024-a", "2024: a"],
      ["event-phase-1-2024-build", "2024: Build"],
      ["section-phase-2", "Phase 2"],
      ["period-phase-2-2025", "2025"],
      ["event-phase-2-2025-b", "2025: b"],
      ["event-phase-2-2025-test", "2025: Test"],
      ["event-phase-2-2025-ship", "2025: Ship"],
      ["section-phase-3", "Phase 3"],
      ["period-phase-3-2026", "2026"],
      ["event-phase-3-2026-c", "2026: c"],
      ["section-phase-4-run", "Phase 4: Run"],
      ["period-phase-4-run-2027", "2027"],
      ["event-phase-4-run-2027-d", "2027: d"]
    ]);
  });

  it("explains unknown references", () => {
    const context = createTourContext("/tmp/history.mmd");
    const diagramSource = "timeline\n2021 : Start";

    expect(createDiagramModel(diagramSource, context).type).toBe("timeline");
    expect(() => resolveLoadedTour({
      context,
      diagramPath: "/tmp/history.mmd",
      diagramSource,
      rawTour: { version: 1, title: "History", diagram: "history.mmd", steps: [{ focus: ["2021"], text: "Start" }] }
    })).toThrow('references unknown Mermaid timeline section, period, or event key "2021"');
  });
});
