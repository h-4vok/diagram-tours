import type { DiagramElement } from "@diagram-tour/core";

import { readOwnerIds } from "./focus-context";
import { injectLabelHighlight } from "./label-highlight";
import { normalizeText, normalizeTextContent, setDiagramElementDataset } from "./rendered-element";

type GanttBar = { label: SVGElement; rect: SVGElement };
type GanttRow = { height: number; width: number };

export function annotateGanttElements(container: HTMLElement, elements: DiagramElement[]): void {
  injectLabelHighlight(container);
  const unclaimed = readGanttBars(container);
  const tasks = elements.filter(({ kind }) => kind === "node");
  const titleCount = container.querySelectorAll("text.sectionTitle").length;

  // Different IDs or titles mean that source and drawing disagree, which could focus the wrong bar.
  if (!hasSameIds(unclaimed, tasks) || titleCount !== countSectionTitles(elements, tasks)) {
    return;
  }
  const bars = annotateGanttTasks(unclaimed, tasks);
  elements.filter(({ kind }) => kind === "group").forEach((section) => annotateGanttSection({ bars, container, section }));
}

function hasSameIds(bars: GanttBar[], tasks: DiagramElement[]): boolean {
  const drawnIds = bars.map(({ rect }) => rect.id).sort();
  const taskIds = tasks.map(({ renderId }) => renderId).sort();

  return JSON.stringify(drawnIds) === JSON.stringify(taskIds);
}

/** Mermaid also draws an empty title when some tasks have no section. */
function countSectionTitles(elements: DiagramElement[], tasks: DiagramElement[]): number {
  const hasLooseTasks = tasks.some((task) => readOwnerIds(task, elements).length === 0);

  return elements.length - tasks.length + Number(hasLooseTasks);
}

function annotateGanttTasks(unclaimed: GanttBar[], tasks: DiagramElement[]): Map<string, GanttBar> {
  return new Map(tasks.map((task) => {
    const bar = takeGanttBar(unclaimed, task);

    [bar.rect, bar.label].forEach((target) => setDiagramElementDataset(target, task));
    return [task.id, bar] as const;
  }));
}

function readGanttBars(container: HTMLElement): GanttBar[] {
  const labels = container.querySelectorAll<SVGElement>("text[id$='-text']");
  const bars = Array.from(container.querySelectorAll<SVGElement>("rect.task"))
    .map((rect, index) => ({ label: labels[index], rect }));

  bars.forEach(alignOverflowingLabel);
  // Mermaid sorts bars by start date; their rows keep the source order.
  return bars.sort((left, right) => readRowCenter(left.rect) - readRowCenter(right.rect));
}

/** With `excludes`, Mermaid can place a label after the bar but still style it as centered inside. */
function alignOverflowingLabel({ label, rect }: GanttBar): void {
  if (readNumber(label, "x") > readNumber(rect, "x") + readNumber(rect, "width")) {
    label.classList.replace("taskText", "taskTextOutsideRight");
  }
}

/** Mermaid allows a repeated ID, so the label and then the row order break ties. */
function takeGanttBar(unclaimed: GanttBar[], task: DiagramElement): GanttBar {
  const candidates = unclaimed.filter(({ rect }) => rect.id === task.renderId);
  const bar = candidates.find(({ label }) => normalizeTextContent(label) === normalizeText(task.label)) ?? candidates[0];

  unclaimed.splice(unclaimed.indexOf(bar), 1);
  return bar;
}

function annotateGanttSection(input: {
  bars: Map<string, GanttBar>;
  container: HTMLElement;
  section: DiagramElement;
}): void {
  const { bars, container, section } = input;
  const title = container.querySelectorAll<SVGElement>("text.sectionTitle")[section.renderOrder!];
  const rows = container.querySelector<SVGElement>("rect.section")!;
  const memberRects = section.renderMemberIds!.map((id) => bars.get(id)!.rect);
  const frame = createSectionFrame(memberRects, { height: readNumber(rows, "height"), width: readNumber(rows, "width") });

  rows.parentElement!.appendChild(frame);
  [title, frame].forEach((target) => setDiagramElementDataset(target, section));
}

/** Mermaid draws one band per task row; the frame outlines all rows of a section as one target. */
function createSectionFrame(memberRects: SVGElement[], row: GanttRow): SVGElement {
  const frame = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  const centers = memberRects.map(readRowCenter);
  const top = Math.min(...centers);

  frame.setAttribute("class", "gantt-section-frame");
  frame.setAttribute("x", "2");
  frame.setAttribute("y", String(top - row.height / 2 - 2));
  frame.setAttribute("width", String(row.width));
  frame.setAttribute("height", String(Math.max(...centers) - top + row.height));

  return frame;
}

/** A `vert` marker is drawn outside its row, but the transform origin of every bar keeps the row center. */
function readRowCenter(rect: SVGElement): number {
  return Number.parseFloat(rect.getAttribute("transform-origin")!.split(" ")[1]);
}

function readNumber(element: SVGElement, attribute: string): number {
  return Number(element.getAttribute(attribute));
}
