import type { ResolvedDiagramTour, ResolvedTourStep } from "@diagram-tour/core";

export interface NodeStepChoice {
  preview: string;
  stepIndex: number;
  stepNumber: number;
}

export interface StepTextSegment {
  content: string;
  kind: "code" | "label" | "text";
}

const LINE_BREAK_PATTERN = /<br\s*\/?>/giu;

export function createStepLabel(step: ResolvedTourStep): string {
  const label = step.focus.map((element) => element.label.replace(LINE_BREAK_PATTERN, " ")).join(", ");

  return label.length > 0 ? label : "Full diagram";
}

export function createStepTextSegments(step: ResolvedTourStep): StepTextSegment[] {
  const labels = step.focus.map((element) => element.label).filter((label) => label.trim().length > 0);

  return step.text
    .replace(LINE_BREAK_PATTERN, "\n")
    .trim()
    .split(createStepTextPattern(labels))
    .filter((content) => content.length > 0)
    .map((content) => createStepTextSegment(content, labels));
}

function createStepTextPattern(labels: string[]): RegExp {
  const labelPatterns = [...labels]
    .sort((left, right) => right.length - left.length)
    .map((label) => `(?<![\\p{L}\\p{N}])${escapePattern(label)}(?![\\p{L}\\p{N}])`);

  return new RegExp(`(${["`[^`]+`", ...labelPatterns].join("|")})`, "u");
}

function escapePattern(value: string): string {
  return value.replace(/[\\^$.*+?()[\]{}|/]/gu, "\\$&");
}

function createStepTextSegment(content: string, labels: string[]): StepTextSegment {
  if (/^`[^`]+`$/u.test(content)) {
    return { content: content.slice(1, -1), kind: "code" };
  }

  return { content, kind: labels.includes(content) ? "label" : "text" };
}

export function createDiagramElementStepIndex(tour: ResolvedDiagramTour): Record<string, number[]> {
  return tour.steps.reduce<Record<string, number[]>>((index, step, stepIndex) => {
    step.focus.forEach((element) => {
      const matches = index[element.id] ?? [];

      index[element.id] = [...matches, stepIndex];
    });

    return index;
  }, {});
}

export const createNodeStepIndex = createDiagramElementStepIndex;

export function createNodeStepChoices(
  tour: ResolvedDiagramTour,
  stepIndexes: number[]
): NodeStepChoice[] {
  return stepIndexes.map((stepIndex) => ({
    preview: createStepPreview(tour.steps[stepIndex].text),
    stepIndex,
    stepNumber: tour.steps[stepIndex].index
  }));
}

export function hasNodeStepMatches(
  nodeStepIndex: Record<string, number[]>,
  elementId: string
): boolean {
  return readDiagramElementStepMatches(nodeStepIndex, elementId).length > 0;
}

export function readDiagramElementStepMatches(
  nodeStepIndex: Record<string, number[]>,
  elementId: string
): number[] {
  return nodeStepIndex[elementId] ?? [];
}

export const readNodeStepMatches = readDiagramElementStepMatches;

function createStepPreview(text: string): string {
  return normalizeStepPreview(text).slice(0, 88).trimEnd() + readPreviewSuffix(text);
}

function normalizeStepPreview(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

function readPreviewSuffix(text: string): string {
  return normalizeStepPreview(text).length > 88 ? "..." : "";
}
