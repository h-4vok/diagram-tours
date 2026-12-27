import { resolve } from "node:path";

import type { DiagramElement } from "@diagram-tour/core";
import { loadResolvedTour } from "@diagram-tour/parser";
import { describe, expect, it } from "vitest";

import { createFocusGroup } from "../src/lib/focus-group";
import { applyFocusState } from "../src/lib/mermaid-diagram";
import { annotateGanttElements } from "../src/lib/mermaid/gantt";

const BAND = '<rect class="section section0" x="0" y="48" width="1100" height="30"></rect>';

describe("Gantt annotation", () => {
  it("maps every fixture target to its bar, label, title, and section frame", async () => {
    const { diagram } = await loadResolvedTour(resolve(process.cwd(), "test/fixtures/gantt/release-schedule.tour.yaml"));
    // Drawn by Mermaid 11.13: bars sorted by start date, and the vertical marker last, at y 35 instead of in row 6.
    const drawn = [["kickoff", 0], ["api", 1], ["task1", 2], ["task3", 4], ["rollout", 5], ["task2", 3], ["deadline", 6]] as const;
    const container = createGantt({
      bars: drawn.map(([id, row]) => ({ id, label: diagram.elements.find(({ renderId }) => renderId === id)!.label, row, vert: id === "deadline" })),
      titles: ["", "Build", "Release"]
    });

    annotateGanttElements(container, diagram.elements);

    expect(readIds(container, "rect.task")).toEqual([
      "kickoff", "api", "task-build-review", "task-release-review", "rollout", "task-build-review-2", "deadline"
    ]);
    expect(readIds(container, "text[id$='-text']")).toEqual(readIds(container, "rect.task"));
    expect(readIds(container, ".sectionTitle")).toEqual([undefined, "section-build", "section-release"]);
    expect(readFrames(container)).toEqual([["section-build", "75", "90"], ["section-release", "165", "90"]]);
    expect(container.querySelectorAll("rect.section[data-node-id], .today[data-node-id]")).toHaveLength(0);
  });

  it("focuses a task and a section independently", () => {
    const container = createGantt({ bars: [{ id: "a", label: "A", row: 0 }, { id: "b", label: "B", row: 1 }], titles: ["Work"] });
    annotateGanttElements(container, [group("section-work", ["a", "b"]), task("a", "A"), task("b", "B")]);

    applyFocusState({ container, focusGroup: createFocusGroup(["a"]) });
    expect(readFocused(container)).toEqual(["a", "a"]);

    applyFocusState({ container, focusGroup: createFocusGroup(["section-work"]) });
    expect(readFocused(container)).toEqual(["section-work", "section-work"]);
  });

  it("uses the label, then the row, to separate bars that share an ID", () => {
    const container = createGantt({
      bars: [
        { id: "x", label: "Same", row: 2 }, { id: "x", label: "Other", row: 1 },
        { id: "x", label: "Same", row: 0 }, { id: "x", label: "\u2660", row: 3 }
      ],
      titles: [""]
    });

    annotateGanttElements(container, [
      task("x", "Same"), { ...task("x", "Other"), id: "x-2" }, { ...task("x", "Same"), id: "x-3" }, { ...task("x", "#spades;"), id: "x-4" }
    ]);

    expect(readIds(container, "rect.task")).toEqual(["x-3", "x-2", "x", "x-4"]);
  });

  it.each([
    ["bars", [group("section-work", ["a", "gone"]), task("a", "A"), task("gone", "Gone")]],
    ["section titles", [task("a", "A"), group("section-work", ["a"]), group("section-gone", [])]]
  ])("marks nothing when the %s differ from the parsed targets", (_, elements) => {
    const container = createGantt({ bars: [{ id: "a", label: "A", row: 0 }], titles: ["Work"] });

    annotateGanttElements(container, elements);

    expect(container.querySelectorAll("[data-node-id]")).toHaveLength(0);
  });

  it("restyles a label that Mermaid placed after the bar but classified as inside", () => {
    const container = createGantt({ bars: [{ id: "a", label: "A", row: 0, labelX: 205 }, { id: "b", label: "B", row: 1, labelX: 150 }], titles: [""] });

    annotateGanttElements(container, [task("a", "A"), task("b", "B")]);

    expect(Array.from(container.querySelectorAll("text[id]"), (label) => label.getAttribute("class"))).toEqual(["taskTextOutsideRight", "taskText"]);
  });
});

type Bar = { id: string; label: string; labelX?: number; row: number; vert?: boolean };

/** Uses Mermaid's geometry for barHeight 24 and barGap 6. */
function createGantt(input: { bars: Bar[]; titles: string[] }): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = [
    '<svg aria-roledescription="gantt">',
    `<g>${BAND}</g><g>`,
    ...input.bars.map(({ id, row, vert }) =>
      `<rect id="${id}" class="task task0" x="100" y="${vert ? 35 : 50 + row * 30}" width="100" height="24" transform-origin="150px ${62 + row * 30}px"></rect>`),
    ...input.bars.map(({ id, label, labelX = 150 }) => `<text id="${id}-text" class="taskText" x="${labelX}">${label}</text>`),
    "</g><g>",
    ...input.titles.map((title) => `<text class="sectionTitle"><tspan>${title}</tspan></text>`),
    '</g><g class="today"><line class="today"></line></g></svg>'
  ].join("");
  return container;
}

function task(id: string, label: string): DiagramElement {
  return { id, kind: "node", label, renderId: id };
}

function group(id: string, renderMemberIds: string[]): DiagramElement {
  return { id, kind: "group", label: id, renderMemberIds, renderOrder: 0 };
}

function readIds(container: HTMLElement, selector: string): Array<string | undefined> {
  return Array.from(container.querySelectorAll<SVGElement>(selector), (element) => element.dataset.nodeId);
}

function readFrames(container: HTMLElement): Array<Array<string | null | undefined>> {
  return Array.from(container.querySelectorAll<SVGElement>(".gantt-section-frame"), (frame) => [
    frame.dataset.nodeId, frame.getAttribute("y"), frame.getAttribute("height")
  ]);
}

function readFocused(container: HTMLElement): Array<string | undefined> {
  return readIds(container, '[data-focus-state="focused"]');
}
