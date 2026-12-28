import type { DiagramElement } from "@diagram-tour/core";

/* Labels are 14 to 16px at full size, so this keeps them close to 9px on a phone. */
const MIN_READABLE_FOCUS_SCALE = 0.6;
const LINE_BREAK_PATTERN = /<br\s*\/?>/giu;

/** What a small screen shows of a step whose focused elements do not fit together: one at a time, in tour order. */
export interface FocusSpotlight {
  index: number;
  items: DiagramElement[];
}

/**
 * Decides whether the reader has to move through the focused elements one by one. That is only worth it when
 * together they would be too small to read and at least one of them is readable alone.
 */
export function createFocusSpotlight(input: {
  elements: DiagramElement[];
  groupScale: number | null;
  readElementScale: (elementId: string) => number | null;
}): FocusSpotlight | null {
  if (isReadable(input.groupScale)) {
    return null;
  }

  const scales = new Map(input.elements.map((element) => [element.id, input.readElementScale(element.id)]));
  const items = input.elements.filter((element, index) => isFirstRendered(input.elements, index, scales));

  return isWorthSplitting(items, scales) ? { index: 0, items } : null;
}

/** Wraps around, so that neither button ever goes dead under the reader's finger or keyboard focus. */
export function moveFocusSpotlight(spotlight: FocusSpotlight, offset: -1 | 1): FocusSpotlight {
  const count = spotlight.items.length;

  return { ...spotlight, index: (spotlight.index + offset + count) % count };
}

export function readSpotlightLabel(spotlight: FocusSpotlight): string {
  return spotlight.items[spotlight.index].label.replace(LINE_BREAK_PATTERN, " ").trim();
}

function isWorthSplitting(items: DiagramElement[], scales: Map<string, number | null>): boolean {
  return items.length > 1 && items.some((element) => isReadable(scales.get(element.id) as number));
}

/* Without a scale nothing was drawn, so there is nothing to split either. */
function isReadable(scale: number | null): boolean {
  return (scale ?? 1) >= MIN_READABLE_FOCUS_SCALE;
}

/* A step may name an element twice, or one that Mermaid did not draw. */
function isFirstRendered(
  elements: DiagramElement[],
  index: number,
  scales: Map<string, number | null>
): boolean {
  const { id } = elements[index];

  return scales.get(id) !== null && elements.findIndex((element) => element.id === id) === index;
}
