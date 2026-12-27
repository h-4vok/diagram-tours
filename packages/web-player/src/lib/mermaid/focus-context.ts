import type { DiagramElement } from "@diagram-tour/core";
import type { FocusGroup } from "$lib/focus-group";

import type { RenderedDiagramElement } from "./rendered-element";

/** Marks an element that supports the listed focus targets without being the target itself. */
export function setFocusContextIds(element: RenderedDiagramElement, elementIds: string[]): void {
  element.dataset.focusContextIds = JSON.stringify(elementIds);
}

export function readOwnerIds(element: DiagramElement, elements: DiagramElement[]): string[] {
  return elements.filter(({ renderMemberIds }) => renderMemberIds?.includes(element.id)).map(({ id }) => id);
}

export function setFocusContext(container: HTMLElement, focusGroup: FocusGroup): void {
  container.querySelectorAll<RenderedDiagramElement>("[data-focus-context-ids]").forEach((element) => {
    const contextIds = JSON.parse(element.dataset.focusContextIds!) as string[];

    element.toggleAttribute("data-focus-context", contextIds.some((id) => focusGroup.elementIds.includes(id)));
  });
}
