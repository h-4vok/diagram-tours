import type { DiagramElement } from "@diagram-tour/core";

import { decodeMermaidEntities } from "./mermaid-entities.js";
import type { DiagramModel } from "./parser-contracts.js";
import { createSemanticKey, readDiagramStatements, readSectionName, reserveUniqueId } from "./statement-source.js";

const SETTING_PATTERN = /^(?:(?:dateFormat|axisFormat|tickInterval|includes|excludes|todayMarker|click|accDescription)\s|(?:inclusiveEndDates|topAxis)\b|weekday\s+\w+day\b|weekend\s+(?:friday|saturday)\b)/iu;
const TASK_PATTERN = /^([^:]+):([^#;]+)/u;
const TASK_TAGS = new Set(["active", "done", "crit", "milestone", "vert"]);
const EXPLICIT_ID_FIELD_COUNT = 3;

type GanttTask = {
  explicitId: string;
  label: string;
  renderId: string;
  section: string;
};

type GanttState = {
  generatedIdCount: number;
  section: string;
  tasks: GanttTask[];
};

export function createGanttDiagramModel(source: string): DiagramModel {
  const state: GanttState = { generatedIdCount: 0, section: "", tasks: [] };
  readDiagramStatements(source, "gantt").forEach((statement) => readGanttStatement(statement, state));

  return { elements: createGanttElements(state.tasks), renderSource: source, type: "gantt" };
}

function readGanttStatement(statement: string, state: GanttState): void {
  const section = readSectionName(statement);
  if (section !== null) {
    state.section = section;
    return;
  }
  if (!SETTING_PATTERN.test(statement)) {
    readGanttTask(statement, state);
  }
}

function readGanttTask(statement: string, state: GanttState): void {
  const match = TASK_PATTERN.exec(statement);
  if (match === null) {
    return;
  }
  const explicitId = decodeMermaidEntities(readExplicitTaskId(match[2]));
  state.tasks.push({
    explicitId,
    label: decodeMermaidEntities(match[1].trim()),
    renderId: explicitId || readGeneratedTaskId(state),
    section: state.section
  });
}

function readExplicitTaskId(data: string): string {
  const fields = data.split(",").map((field) => field.trim());
  const untagged = fields.slice(fields.findIndex((field) => !TASK_TAGS.has(field)));

  return untagged.length === EXPLICIT_ID_FIELD_COUNT ? untagged[0] : "";
}

/** Mermaid numbers only the tasks without an ID, and uses that number as the SVG ID. */
function readGeneratedTaskId(state: GanttState): string {
  state.generatedIdCount += 1;
  return `task${state.generatedIdCount}`;
}

function createGanttElements(tasks: GanttTask[]): DiagramElement[] {
  const taskElements = createTaskElements(tasks);
  const usedIds = new Set([...taskElements.values()].map(({ id }) => id));
  const sections = [...new Set(tasks.map(({ section }) => section))];
  // Mermaid draws section titles in object-key order, which moves integer-like names to the front.
  const titleOrder = Object.keys(Object.fromEntries(sections.map((section) => [section, true])));

  return sections.flatMap((section) => {
    const members = tasks.filter((task) => task.section === section).map((task) => taskElements.get(task)!);

    return section === "" ? members : [
      createSectionElement({ members, order: titleOrder.indexOf(section), section, usedIds }),
      ...members
    ];
  });
}

function createTaskElements(tasks: GanttTask[]): Map<GanttTask, DiagramElement> {
  const usedIds = new Set<string>();
  const elements = new Map<GanttTask, DiagramElement>();
  // Explicit IDs are reserved first so a derived key can never take one.
  const explicitFirst = [...tasks].sort((left, right) => Number(right.explicitId !== "") - Number(left.explicitId !== ""));

  explicitFirst.forEach((task) => {
    elements.set(task, {
      id: reserveUniqueId(task.explicitId || createSemanticKey("task", task.section, task.label), usedIds),
      kind: "node",
      label: task.label,
      renderId: task.renderId
    });
  });

  return elements;
}

function createSectionElement(input: {
  members: DiagramElement[];
  order: number;
  section: string;
  usedIds: Set<string>;
}): DiagramElement {
  return {
    id: reserveUniqueId(createSemanticKey("section", input.section), input.usedIds),
    kind: "group",
    label: decodeMermaidEntities(input.section),
    renderMemberIds: input.members.map(({ id }) => id),
    renderOrder: input.order
  };
}
