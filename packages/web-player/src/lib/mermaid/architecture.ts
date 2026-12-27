import type { DiagramElement } from "@diagram-tour/core";

import { type RenderedDiagramElement, setDiagramElementDataset } from "./rendered-element";

export function annotateArchitectureElements(container: HTMLElement, elements: DiagramElement[]): void {
  elements.forEach((element) => annotateArchitectureElement(container, element, elements));
}

function annotateArchitectureElement(container: HTMLElement, element: DiagramElement, elements: DiagramElement[]): void {
  readArchitectureTargets(container, element, elements).forEach((target) => {
    setDiagramElementDataset(target, element);
  });
}

function readArchitectureTargets(container: HTMLElement, element: DiagramElement, elements: DiagramElement[]): RenderedDiagramElement[] {
  return element.kind === "transition"
    ? readArchitectureConnectionTargets(container, element, elements)
    : readArchitectureNodeTargets(container, element);
}

function readArchitectureConnectionTargets(container: HTMLElement, element: DiagramElement, elements: DiagramElement[]): RenderedDiagramElement[] {
  if (element.renderId === undefined) { return []; }
  const duplicateIndex = elements.filter((candidate) => isPriorArchitectureEdge(candidate, element)).length;
  const renderedEdge = container.querySelectorAll<RenderedDiagramElement>(`.architecture-edges [id="${element.renderId}"]`)[duplicateIndex] ?? null;
  return readArchitectureEdgeGroup(renderedEdge);
}

function isPriorArchitectureEdge(candidate: DiagramElement, element: DiagramElement): boolean {
  if (candidate.kind !== "transition") { return false; }
  if (candidate.renderId !== element.renderId) { return false; }
  return Number(candidate.renderOrder) < Number(element.renderOrder);
}

function readArchitectureEdgeGroup(renderedEdge: RenderedDiagramElement | null): RenderedDiagramElement[] {
  if (renderedEdge === null) { return []; }
  const target = renderedEdge.closest("g");
  return target === null ? [] : [target as RenderedDiagramElement];
}

function readArchitectureNodeTargets(container: HTMLElement, element: DiagramElement): RenderedDiagramElement[] {
  const target = readArchitectureNodeTarget(container, element);
  if (target === null) { return []; }
  return element.kind === "group" ? readArchitectureGroupTargets(target) : [target];
}

function readArchitectureGroupTargets(target: RenderedDiagramElement): RenderedDiagramElement[] {
  const label = target.nextElementSibling;
  return label === null ? [target] : [target, label as RenderedDiagramElement];
}

function readArchitectureNodeTarget(container: HTMLElement, element: DiagramElement): RenderedDiagramElement | null {
  const id = readArchitectureRenderedId(element);
  return container.querySelector<RenderedDiagramElement>(`[id="${id}"]`);
}

function readArchitectureRenderedId(element: DiagramElement): string {
  const ids = { group: `group-${element.id.slice(6)}`, junction: `node-${element.id.slice(9)}`, node: `service-${element.id.slice(8)}` };
  return ids[element.kind as "group" | "junction" | "node"];
}
