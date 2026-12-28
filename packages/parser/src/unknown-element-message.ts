import { basename } from "node:path";

import type { DiagramElement } from "@diagram-tour/core";

import { createTourMessage, type TourContext } from "./tour-context.js";

const VISIBLE_ELEMENTS = 8;
const VISIBLE_LABEL_LENGTH = 40;

type UnknownElement = {
  context: TourContext;
  diagramPath: string;
  elementId: string;
  elementIndex: Map<string, DiagramElement>;
  kind: "focus" | "text";
  stepIndex: number;
};

export function createUnknownElementMessage(input: UnknownElement): string {
  const diagramName = basename(input.diagramPath);
  const reference = input.kind === "focus" ? `focuses "${input.elementId}"` : `mentions "{{${input.elementId}}}"`;

  return createTourMessage(
    input.context,
    `Step ${input.stepIndex} ${reference}, which is not in ${diagramName}.\n${createHint(input, diagramName)}`
  );
}

function createHint(input: UnknownElement, diagramName: string): string {
  const elements = [...new Set(input.elementIndex.values())];

  if (elements.length === 0) {
    return `${diagramName} has nothing that a step can point to.`;
  }

  return `${createSuggestion(input.elementId, elements)}You can ${VERBS[input.kind]}: ${formatElements(elements)}`;
}

function formatElements(elements: DiagramElement[]): string {
  const visible = elements.slice(0, VISIBLE_ELEMENTS).map(formatElement).join(", ");
  const hidden = elements.length - VISIBLE_ELEMENTS;

  return hidden > 0 ? `${visible}, and ${hidden} more` : visible;
}

function formatElement({ id, label }: DiagramElement): string {
  const text = label.replace(/<br\s*\/?>|\s+/giu, " ").trim();
  const shortText = text.length > VISIBLE_LABEL_LENGTH ? `${text.slice(0, VISIBLE_LABEL_LENGTH - 3).trimEnd()}...` : text;

  return ["", id].includes(text) ? id : `${id} (${shortText})`;
}

function createSuggestion(typed: string, elements: DiagramElement[]): string {
  const [closest] = elements
    .map(({ id, label }) => ({ distance: Math.min(readDistance(typed, id), readDistance(typed, label)), id }))
    .sort((left, right) => left.distance - right.distance);

  return closest!.distance <= readTypoLimit(typed) ? `Did you mean "${closest!.id}"? ` : "";
}

// One typo per three characters; one-character IDs are too short to guess from.
function readTypoLimit(typed: string): number {
  return typed.length === 1 ? 0 : Math.ceil(typed.length / 3);
}

// Levenshtein distance, ignoring case.
function readDistance(left: string, right: string): number {
  const target = [...right.toLowerCase()];
  let row = [0, ...target.map((_, index) => index + 1)];

  for (const character of left.toLowerCase()) {
    const next = [row[0]! + 1];

    target.forEach((candidate, index) => {
      const replaced = row[index]! + Number(candidate !== character);

      next.push(Math.min(replaced, row[index + 1]! + 1, next[index]! + 1));
    });
    row = next;
  }

  return row.at(-1)!;
}

const VERBS = { focus: "focus", text: "mention" };
