import type { DiagramElement } from "@diagram-tour/core";

import { decodeMermaidEntities } from "./mermaid-entities.js";
import type { DiagramModel } from "./parser-contracts.js";
import { createSemanticKey, readDiagramStatements, readSectionName, reserveUniqueId } from "./statement-source.js";

// A colon separates events only when whitespace follows it, so an event can contain "09:30".
const EVENT_SEPARATOR = /:(?=\s)/u;
// Mermaid reads `#` as a comment only inside a period; events and section names draw it.
const PERIOD_COMMENT = /^([^:#]*)#.*/u;

type TimelinePeriod = {
  events: string[];
  label: string;
  section: string;
};

type TimelineState = {
  periods: TimelinePeriod[];
  section: string;
  sections: string[];
};

export function createTimelineDiagramModel(source: string): DiagramModel {
  const state: TimelineState = { periods: [], section: "", sections: [] };
  readDiagramStatements(source, "timeline").forEach((statement) => readTimelineStatement(statement, state));

  return { elements: createTimelineElements(state), renderSource: source, type: "timeline" };
}

function readTimelineStatement(statement: string, state: TimelineState): void {
  const section = readSectionName(statement);
  if (section !== null) {
    // Mermaid ends the name at the first separator and adds the rest as events of the previous period.
    const [name, ...events] = section.split(EVENT_SEPARATOR).map((part) => part.trim());
    state.section = name;
    state.sections.push(name);
    state.periods.at(-1)?.events.push(...events);
    return;
  }
  readTimelinePeriod(statement, state);
}

function readTimelinePeriod(statement: string, state: TimelineState): void {
  const [label, ...events] = statement.replace(PERIOD_COMMENT, "$1").split(EVENT_SEPARATOR).map((part) => part.trim());
  if (label !== "") {
    state.periods.push({ events, label, section: state.section });
    return;
  }
  state.periods.at(-1)?.events.push(...events);
}

/** Follows Mermaid's drawing order, which the player uses to match targets to cards. */
function createTimelineElements({ periods, sections }: TimelineState): DiagramElement[] {
  const usedIds = new Set<string>();
  if (sections.length === 0) {
    return createPeriodElements(periods, usedIds);
  }

  return sections.flatMap((section) => {
    const members = createPeriodElements(periods.filter((period) => period.section === section), usedIds);

    return [{
      id: reserveUniqueId(createSemanticKey("section", section), usedIds),
      kind: "group" as const,
      label: decodeMermaidEntities(section),
      renderMemberIds: members.map(({ id }) => id)
    }, ...members];
  });
}

function createPeriodElements(periods: TimelinePeriod[], usedIds: Set<string>): DiagramElement[] {
  return periods.flatMap(({ events, label, section }) => {
    const eventElements = events.map((event): DiagramElement => ({
      id: reserveUniqueId(createSemanticKey("event", section, label, event), usedIds),
      kind: "node",
      label: `${decodeMermaidEntities(label)}: ${decodeMermaidEntities(event)}`
    }));

    return [{
      id: reserveUniqueId(createSemanticKey("period", section, label), usedIds),
      kind: "node" as const,
      label: decodeMermaidEntities(label),
      renderMemberIds: eventElements.map(({ id }) => id)
    }, ...eventElements];
  });
}
