import type { ResolvedDiagram } from "@diagram-tour/core";
import type { FocusGroup } from "$lib/focus-group";

import { isFocusedFlowchartElement } from "./focus-state";
import { cloneMessageMarker, readExistingClonedMarker, readLineMarkerElement } from "./markers";
import { type RenderedDiagramElement, setAuxiliaryDiagramElementDataset } from "./rendered-element";
import {
  FLOWCHART_CONNECTOR_SELECTOR,
  type FlowchartConnectorEndpoint,
  type SvgNodeBounds,
  readFlowchartConnectorEndpointFromGeometry,
  readFlowchartNodeBounds
} from "./svg-geometry";

const FLOWCHART_MARKER_ATTRIBUTES = ["marker-start", "marker-end"] as const;

export function annotateFlowchartConnectors(container: HTMLElement, diagram: ResolvedDiagram): void {
  if (diagram.type !== "flowchart") {
    return;
  }

  annotateFlowchartConnectorsFromDom(container);
}

export function ensureFlowchartConnectorsAnnotated(container: HTMLElement): void {
  if (!hasUnannotatedFlowchartConnector(container)) {
    return;
  }

  annotateFlowchartConnectorsFromDom(container);
}

function hasUnannotatedFlowchartConnector(container: HTMLElement): boolean {
  return readFlowchartConnectorElements(container).some((element) => element.dataset.connectorRole === undefined);
}

function annotateFlowchartConnectorsFromDom(container: HTMLElement): void {
  const nodeBounds = readFlowchartNodeBounds(container);

  readFlowchartConnectorElements(container).forEach((element, index) => {
    annotateFlowchartConnector(element, nodeBounds, index);
  });
}

function readFlowchartConnectorElements(container: HTMLElement): SVGElement[] {
  return Array.from(container.querySelectorAll<SVGElement>(FLOWCHART_CONNECTOR_SELECTOR)).filter(
    (element, index, collection) => collection.indexOf(element) === index
  );
}

function annotateFlowchartConnector(
  element: SVGElement,
  nodeBounds: SvgNodeBounds[],
  index: number
): void {
  const endpoint = readAnnotatedFlowchartTransitionEndpoint(element) ?? readFlowchartConnectorEndpoint(element, nodeBounds);

  if (endpoint === null) {
    return;
  }

  element.dataset.connectorRole = "flow";
  element.dataset.connectorId = `flow-${index}`;
  element.dataset.connectorSourceId = endpoint.sourceId;
  element.dataset.connectorTargetId = endpoint.targetId;
  annotateFlowchartConnectorMarkers(element);
}

function readAnnotatedFlowchartTransitionEndpoint(element: SVGElement): FlowchartConnectorEndpoint | null {
  const sourceId = element.dataset.connectorSourceId;
  const targetId = element.dataset.connectorTargetId;

  return sourceId !== undefined && targetId !== undefined ? { sourceId, targetId } : null;
}

function readFlowchartConnectorEndpoint(
  element: SVGElement,
  nodeBounds: SvgNodeBounds[]
): FlowchartConnectorEndpoint | null {
  return (
    readFlowchartConnectorEndpointFromEdgeId(element, nodeBounds) ??
    readFlowchartConnectorEndpointFromClassNames(element, nodeBounds) ??
    readFlowchartConnectorEndpointFromGeometry(element, nodeBounds)
  );
}

function readFlowchartConnectorEndpointFromEdgeId(
  element: SVGElement,
  nodeBounds: SvgNodeBounds[]
): FlowchartConnectorEndpoint | null {
  const edgeId = readFlowchartConnectorEdgeId(element);

  if (edgeId === null) {
    return null;
  }

  return readConnectorEndpointFromEncodedEdgeId(edgeId, nodeBounds);
}

function readFlowchartConnectorEdgeId(element: SVGElement): string | null {
  return element.getAttribute("data-id") ?? element.getAttribute("id");
}

function readConnectorEndpointFromEncodedEdgeId(
  edgeId: string,
  nodeBounds: SvgNodeBounds[]
): FlowchartConnectorEndpoint | null {
  const normalizedEdgeId = readNormalizedEdgeId(edgeId);
  const elementIds = readSortedElementIds(nodeBounds);
  const sourceId = readEncodedEdgeSourceId(normalizedEdgeId, elementIds);
  const targetId = readEncodedEdgeTargetId(normalizedEdgeId, sourceId);

  return isCompleteEncodedEdgeEndpoint(sourceId, targetId, elementIds)
    ? { sourceId: sourceId as string, targetId: targetId as string }
    : null;
}

function readNormalizedEdgeId(edgeId: string): string | null {
  return edgeId.match(/^L_(.+)_\d+$/u)?.[1] ?? null;
}

function readSortedElementIds(nodeBounds: SvgNodeBounds[]): string[] {
  return nodeBounds.map((bounds) => bounds.elementId).sort((left, right) => right.length - left.length);
}

function readEncodedEdgeSourceId(normalizedEdgeId: string | null, elementIds: string[]): string | null {
  if (normalizedEdgeId === null) {
    return null;
  }

  return (
    elementIds.find((sourceId) => normalizedEdgeId.startsWith(`${sourceId}_`)) ?? null
  );
}

function readEncodedEdgeTargetId(normalizedEdgeId: string | null, sourceId: string | null): string | null {
  return normalizedEdgeId !== null && sourceId !== null ? normalizedEdgeId.slice(`${sourceId}_`.length) : null;
}

function isCompleteEncodedEdgeEndpoint(
  sourceId: string | null,
  targetId: string | null,
  elementIds: string[]
): boolean {
  return (
    hasEncodedEdgeIds(sourceId, targetId) &&
    hasDistinctEncodedEdgeIds(sourceId as string, targetId) &&
    elementIds.includes(targetId)
  );
}

function hasEncodedEdgeIds(sourceId: string | null, targetId: string | null): targetId is string {
  return sourceId !== null && targetId !== null && targetId.length > 0;
}

function hasDistinctEncodedEdgeIds(sourceId: string, targetId: string): boolean {
  return sourceId !== targetId;
}

function readFlowchartConnectorEndpointFromClassNames(
  element: SVGElement,
  _nodeBounds: SvgNodeBounds[]
): FlowchartConnectorEndpoint | null {
  const className = readFlowchartConnectorClassName(element);
  const sourceId = readConnectorClassEndpoint(className, "LS");
  const targetId = readConnectorClassEndpoint(className, "LE");

  return hasDistinctConnectorEndpoints(sourceId, targetId)
    ? {
        sourceId,
        targetId: targetId as string
      }
    : null;
}

function readFlowchartConnectorClassName(element: SVGElement): string {
  return [element.getAttribute("class"), element.parentElement?.getAttribute("class")].filter(Boolean).join(" ");
}

function readConnectorClassEndpoint(className: string, prefix: "LE" | "LS"): string | null {
  const match = className.match(new RegExp(`(?:^|\\s)${prefix}-([^\\s]+)`));

  return match?.[1] ?? null;
}

function hasDistinctConnectorEndpoints(sourceId: string | null, targetId: string | null): sourceId is string {
  return sourceId !== null && targetId !== null && sourceId !== targetId;
}

function annotateFlowchartConnectorMarkers(element: SVGElement): void {
  for (const attributeName of FLOWCHART_MARKER_ATTRIBUTES) {
    annotateFlowchartConnectorMarker(element, attributeName);
  }
}

function annotateFlowchartConnectorMarker(
  element: SVGElement,
  attributeName: (typeof FLOWCHART_MARKER_ATTRIBUTES)[number]
): void {
  const markerElement = readLineMarkerElement(element, attributeName);

  if (markerElement === null) {
    return;
  }

  const connectorId = element.dataset.connectorId as string;
  const clonedMarker = readOrCloneConnectorMarker(markerElement, connectorId, attributeName);

  setConnectorMarkerDataset(clonedMarker, element);
  element.setAttribute(attributeName, `url(#${clonedMarker.id})`);
}

function readOrCloneConnectorMarker(
  markerElement: SVGMarkerElement,
  connectorId: string,
  attributeName: (typeof FLOWCHART_MARKER_ATTRIBUTES)[number]
): SVGMarkerElement {
  const clonedMarkerId = `${markerElement.id}-${connectorId}-${attributeName}`;
  const existingClone = readExistingClonedMarker(markerElement, clonedMarkerId);

  return existingClone ?? cloneMessageMarker(markerElement, clonedMarkerId);
}

function setConnectorMarkerDataset(markerElement: SVGMarkerElement, connectorElement: SVGElement): void {
  assignConnectorDataset(markerElement, connectorElement);
  setAuxiliaryDiagramElementDataset(markerElement);
  markerElement
    .querySelectorAll<RenderedDiagramElement>("path, line, polygon, polyline, circle, ellipse")
    .forEach((element) => annotateConnectorMarkerChild(element, connectorElement));
}

function annotateConnectorMarkerChild(element: RenderedDiagramElement, connectorElement: SVGElement): void {
  assignConnectorDataset(element, connectorElement);
  setAuxiliaryDiagramElementDataset(element);
}

function assignConnectorDataset(element: RenderedDiagramElement, connectorElement: SVGElement): void {
  element.dataset.connectorRole = "flow-marker";
  if (connectorElement.dataset.diagramElementId !== undefined) {
    element.dataset.diagramElementId = connectorElement.dataset.diagramElementId;
  }
  element.dataset.connectorId = readConnectorDatasetValue(connectorElement, "connectorId");
  element.dataset.connectorSourceId = readConnectorDatasetValue(connectorElement, "connectorSourceId");
  element.dataset.connectorTargetId = readConnectorDatasetValue(connectorElement, "connectorTargetId");
}

function readConnectorDatasetValue(
  element: SVGElement,
  key: "connectorId" | "connectorSourceId" | "connectorTargetId"
): string {
  return element.dataset[key] as string;
}

export function annotateConnectorLabels(container: HTMLElement): void {
  container.querySelectorAll<HTMLElement>(".edgeLabel").forEach((element) => {
    element.dataset.connectorRole = "label";
  });
}

export function setConnectorContext(container: HTMLElement, focusGroup: FocusGroup): void {
  const focusedElementIds = new Set(focusGroup.elementIds);

  setConnectorLabelState(container, focusGroup);
  setFlowConnectorState(container, focusGroup, focusedElementIds);
}

function setConnectorLabelState(container: HTMLElement, focusGroup: FocusGroup): void {
  const focusedElementIds = new Set(focusGroup.elementIds);
  container.querySelectorAll<HTMLElement>('[data-connector-role="label"]').forEach((element) => {
    const state = readConnectorLabelState(element, focusGroup, focusedElementIds);
    if (state === null) {
      element.removeAttribute("data-connector-state");

      return;
    }

    element.dataset.connectorState = state;
  });
}

function readConnectorLabelState(
  element: HTMLElement,
  focusGroup: FocusGroup,
  focusedElementIds: Set<string>
): "active" | "context" | null {
  if (focusGroup.mode === "empty") {
    return null;
  }

  return isFocusedConnectorLabel(element, focusedElementIds) ? "active" : "context";
}

function isFocusedConnectorLabel(element: HTMLElement, focusedElementIds: Set<string>): boolean {
  const elementId = element.dataset.diagramElementId;

  return elementId !== undefined && focusedElementIds.has(elementId);
}

function setFlowConnectorState(
  container: HTMLElement,
  focusGroup: FocusGroup,
  focusedElementIds: Set<string>
): void {
  readFlowConnectorTargets(container).forEach((element) => {
    if (focusGroup.mode === "empty") {
      element.removeAttribute("data-connector-state");

      return;
    }

    element.dataset.connectorState = isActiveFlowConnector(element, focusGroup, focusedElementIds)
      ? "active"
      : "context";
  });
}

function readFlowConnectorTargets(container: HTMLElement): NodeListOf<SVGElement> {
  return container.querySelectorAll<SVGElement>('[data-connector-role="flow"], [data-connector-role="flow-marker"]');
}

function isActiveFlowConnector(
  element: SVGElement,
  focusGroup: FocusGroup,
  focusedElementIds: Set<string>
): boolean {
  const elementId = element.dataset.diagramElementId;
  if (isFocusedFlowchartElement(elementId, focusedElementIds)) {
    return true;
  }

  const sourceId = element.dataset.connectorSourceId;
  const targetId = element.dataset.connectorTargetId;
  return shouldEvaluateActiveFlowConnector(focusGroup) && hasFocusedConnectorEndpoints(sourceId, targetId, focusedElementIds);
}

function shouldEvaluateActiveFlowConnector(focusGroup: FocusGroup): boolean {
  return focusGroup.mode === "group";
}

function hasFocusedConnectorEndpoints(
  sourceId: string | undefined,
  targetId: string | undefined,
  focusedElementIds: Set<string>
): boolean {
  const hasSource = hasFocusedConnectorEndpoint(sourceId, focusedElementIds);
  const hasTarget = hasFocusedConnectorEndpoint(targetId, focusedElementIds);

  return hasSource && hasTarget;
}

function hasFocusedConnectorEndpoint(
  value: string | undefined,
  focusedElementIds: Set<string>
): boolean {
  return value !== undefined && focusedElementIds.has(value);
}
