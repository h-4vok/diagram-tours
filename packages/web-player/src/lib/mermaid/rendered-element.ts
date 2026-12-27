import type { DiagramElement } from "@diagram-tour/core";


export const APP_NODE_CLASS_PREFIX = "diagram_tour_node_";
export type RenderedDiagramElement = HTMLElement | SVGElement;

export function setFlowchartTransitionEndpoint(
  element: RenderedDiagramElement,
  key: "connectorSourceId" | "connectorTargetId",
  value: string | undefined
): void {
  if (value !== undefined) {
    element.dataset[key] = value;
  }
}

export function annotateSankeyRenderedElement(
  renderedElement: RenderedDiagramElement | undefined,
  element: DiagramElement
): void {
  if (renderedElement !== undefined) {
    setDiagramElementDataset(renderedElement, element);
  }
}

export function normalizeTextContent(element: Element): string {
  return normalizeText(element.textContent || "");
}

export function normalizeText(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

export function setDiagramElementDataset(element: RenderedDiagramElement, diagramElement: DiagramElement): void {
  element.dataset.diagramElementId = diagramElement.id;
  element.dataset.diagramElementKind = diagramElement.kind;
  element.dataset.diagramElementLabel = diagramElement.label;
  element.dataset.nodeId = diagramElement.id;
  element.dataset.nodeLabel = diagramElement.label;
}

export function setAuxiliaryDiagramElementDataset(element: RenderedDiagramElement): void {
  element.dataset.diagramElementAuxiliary = "true";
}

export function createNodeClass(nodeId: string): string {
  return `${APP_NODE_CLASS_PREFIX}${nodeId}`;
}

export function readDiagramElementId(element: RenderedDiagramElement): string {
  return (element.dataset.diagramElementId ?? element.dataset.nodeId) as string;
}
