import type { DiagramElement } from "@diagram-tour/core";

import { decodeMermaidEntities } from "./mermaid-entities.js";
import type { DiagramModel } from "./parser-contracts.js";
import { createSemanticKey, readDiagramStatements, readSectionName, reserveUniqueId } from "./statement-source.js";

const ACTION_PATTERN = /^([^:#;]+):([^#;]+)/u;

type JourneyAction = {
  actors: string[];
  label: string;
  section: string;
};

type JourneyState = {
  actions: JourneyAction[];
  section: string;
};

type JourneyGroup = {
  actions: JourneyAction[];
  section: string;
};

export function createJourneyDiagramModel(source: string): DiagramModel {
  const state: JourneyState = { actions: [], section: "" };
  readDiagramStatements(source, "journey").forEach((statement) => readJourneyStatement(statement, state));

  return { elements: createJourneyElements(state.actions), renderSource: source, type: "journey" };
}

function readJourneyStatement(statement: string, state: JourneyState): void {
  const section = readSectionName(statement);
  if (section !== null) {
    // Unlike the other types, Mermaid ends a journey section name at `#`.
    state.section = section.split("#")[0].trim();
    return;
  }
  readJourneyAction(statement, state);
}

function readJourneyAction(statement: string, state: JourneyState): void {
  const match = ACTION_PATTERN.exec(statement);
  if (match !== null) {
    state.actions.push({ actors: readActionActors(match[2]), label: match[1].trim(), section: state.section });
  }
}

/** Action data is `score` or `score: actor, actor`. */
function readActionActors(data: string): string[] {
  const actors = data.split(":").at(1);

  return actors === undefined ? [] : actors.split(",").map((actor) => actor.trim());
}

function createJourneyElements(actions: JourneyAction[]): DiagramElement[] {
  const usedIds = new Set<string>();
  const actionElements = new Map(actions.map((action): [JourneyAction, DiagramElement] => [action, {
    id: reserveUniqueId(createSemanticKey("action", action.section, action.label), usedIds),
    kind: "node",
    label: decodeMermaidEntities(action.label)
  }]));

  return [
    ...createActorElements(actionElements, usedIds),
    ...groupConsecutiveActions(actions).flatMap((group) => createGroupElements({ actionElements, group, usedIds }))
  ];
}

function createActorElements(actionElements: Map<JourneyAction, DiagramElement>, usedIds: Set<string>): DiagramElement[] {
  const actions = [...actionElements.keys()];
  // Mermaid sorts actors by name and uses the position as their legend class.
  const names = [...new Set(actions.flatMap(({ actors }) => actors))].sort();

  return names.map((name, renderOrder): DiagramElement => ({
    id: reserveUniqueId(createSemanticKey("actor", name), usedIds),
    kind: "participant",
    label: decodeMermaidEntities(name),
    renderMemberIds: actions.filter(({ actors }) => actors.includes(name)).map((action) => actionElements.get(action)!.id),
    renderOrder
  })).filter(({ label }) => label !== "");
}

/** Mermaid draws a section header each time the section changes between two actions. */
function groupConsecutiveActions(actions: JourneyAction[]): JourneyGroup[] {
  return actions.reduce<JourneyGroup[]>((groups, action) => {
    const current = groups.at(-1);
    if (current?.section === action.section) {
      current.actions.push(action);
      return groups;
    }
    return [...groups, { actions: [action], section: action.section }];
  }, []);
}

function createGroupElements(input: {
  actionElements: Map<JourneyAction, DiagramElement>;
  group: JourneyGroup;
  usedIds: Set<string>;
}): DiagramElement[] {
  const members = input.group.actions.map((action) => input.actionElements.get(action)!);

  return input.group.section === "" ? members : [{
    id: reserveUniqueId(createSemanticKey("section", input.group.section), input.usedIds),
    kind: "group",
    label: decodeMermaidEntities(input.group.section),
    renderMemberIds: members.map(({ id }) => id)
  }, ...members];
}
