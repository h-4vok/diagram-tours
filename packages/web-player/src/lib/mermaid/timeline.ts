import type { DiagramElement } from "@diagram-tour/core";

import { readOwnerIds, setFocusContextIds } from "./focus-context";
import { injectLabelHighlight } from "./label-highlight";
import { setDiagramElementDataset } from "./rendered-element";

/** Targets follow Mermaid's drawing order: section, period, then the events of that period. */
export function annotateTimelineElements(container: HTMLElement, elements: DiagramElement[]): void {
  const cards = container.querySelectorAll<SVGElement>("g.timeline-node");

  // Order is the only link between source and cards, so a different count could focus the wrong card.
  if (cards.length !== elements.length) {
    return;
  }
  injectLabelHighlight(container);
  elements.forEach((element, index) => {
    setDiagramElementDataset(cards[index], element);
    setFocusContextIds(cards[index], readRelatedIds(element, elements));
  });
}

/** An event keeps its date in view, and a section or period keeps its members in view. */
function readRelatedIds(element: DiagramElement, elements: DiagramElement[]): string[] {
  const events = element.kind === "node" ? element.renderMemberIds ?? [] : [];

  return [...readOwnerIds(element, elements), ...events];
}
