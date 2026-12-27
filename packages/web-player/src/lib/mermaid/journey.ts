import type { DiagramElement } from "@diagram-tour/core";

import { readOwnerIds, setFocusContextIds } from "./focus-context";
import { injectLabelHighlight } from "./label-highlight";
import { setDiagramElementDataset } from "./rendered-element";

const ACTOR_COLOR_COUNT = 8;

export function annotateJourneyElements(container: HTMLElement, elements: DiagramElement[]): void {
  injectLabelHighlight(container);
  container.querySelectorAll<SVGElement>('circle[class^="actor-"]').forEach(setActorColor);
  // Order is the only link between source and shapes, so a different count could focus the wrong one.
  if (!hasMatchingShapes(container, elements)) {
    return;
  }
  annotateJourneyCards({ cards: container.querySelectorAll("rect.journey-section"), elements, kind: "group" });
  annotateJourneyCards({ cards: container.querySelectorAll("rect.task"), elements, kind: "node" });
  readKind(elements, "participant").forEach((actor) => annotateJourneyActor(container, actor));
}

function readKind(elements: DiagramElement[], kind: DiagramElement["kind"]): DiagramElement[] {
  return elements.filter((element) => element.kind === kind);
}

/** Mermaid has colors for six actors only, so the chart palette repeats after its eighth color. */
function setActorColor(dot: SVGElement): void {
  const position = Number(dot.getAttribute("class")!.slice("actor-".length));

  dot.style.setProperty("--journey-actor-fill", `var(--chart-${position % ACTOR_COLOR_COUNT + 1})`);
}

function hasMatchingShapes(container: HTMLElement, elements: DiagramElement[]): boolean {
  const count = (selector: string): number => container.querySelectorAll(selector).length;

  return count("rect.journey-section") === readKind(elements, "group").length
    && count("rect.task") === readKind(elements, "node").length
    // An empty name takes the first legend position but is no target, so the last position gives the count.
    && readKind(elements, "participant").slice(-1)
      .every(({ renderOrder }) => renderOrder! + 1 === count('svg > circle[class^="actor-"]'));
}

/** Each section or action is a group with its card, and an action group also holds its score and actor dots. */
function annotateJourneyCards(input: {
  cards: NodeListOf<SVGElement>;
  elements: DiagramElement[];
  kind: DiagramElement["kind"];
}): void {
  readKind(input.elements, input.kind).forEach((element, index) => {
    const card = input.cards[index].parentElement!;

    setDiagramElementDataset(card, element);
    setFocusContextIds(card, readOwnerIds(element, input.elements));
  });
}

function annotateJourneyActor(container: HTMLElement, actor: DiagramElement): void {
  const legendDot = container.querySelector<SVGElement>(`svg > circle.actor-${actor.renderOrder}`)!;

  [legendDot, ...readLegendLines(legendDot)].forEach((target) => setDiagramElementDataset(target, actor));
  container.querySelectorAll<SVGElement>(`g > circle.actor-${actor.renderOrder}`)
    .forEach((dot) => setFocusContextIds(dot, [actor.id]));
}

/** Mermaid wraps a long actor name into several text elements after its dot. */
function readLegendLines(legendDot: SVGElement): SVGElement[] {
  const lines: SVGElement[] = [];
  let next = legendDot.nextElementSibling;
  while (next?.matches("text.legend")) {
    lines.push(next as SVGElement);
    next = next.nextElementSibling;
  }
  return lines;
}
