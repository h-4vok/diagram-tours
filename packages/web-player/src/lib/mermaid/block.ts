import type { DiagramElement } from "@diagram-tour/core";

import { type RenderedDiagramElement, setDiagramElementDataset } from "./rendered-element";

export function annotateBlockElements(container: HTMLElement, elements: DiagramElement[]): void {
  const rendered = new Map(
    Array.from(container.querySelectorAll<RenderedDiagramElement>("g.block > [id]"), (element) => [element.id, element])
  );

  readMatchedElements(container, elements).forEach((element) => {
    const target = rendered.get(element.renderId as string);

    if (target !== undefined) {
      [target, ...readConnectorLabel(target)].forEach((part) => setDiagramElementDataset(part, element));
    }
  });
}

/** Connector IDs count repeats, so one unread connector could shift the rest: highlight none instead. */
function readMatchedElements(container: HTMLElement, elements: DiagramElement[]): DiagramElement[] {
  const blocks = elements.filter(({ kind }) => kind !== "relationship");
  const drawnConnectors = container.querySelectorAll("g.block > path[id]").length;

  return drawnConnectors === elements.length - blocks.length ? elements : blocks;
}

/** Mermaid inserts a connector label right after its path, without any ID of its own. */
function readConnectorLabel(target: RenderedDiagramElement): RenderedDiagramElement[] {
  const next = target.nextElementSibling;

  return next?.matches(".edgeLabel") ? [next as RenderedDiagramElement] : [];
}
