import type { DiagramElement } from "@diagram-tour/core";

import {
  APP_NODE_CLASS_PREFIX,
  type RenderedDiagramElement,
  createNodeClass,
  normalizeTextContent,
  setDiagramElementDataset,
  setFlowchartTransitionEndpoint
} from "./rendered-element";
import {
  FLOWCHART_CONNECTOR_SELECTOR,
  type SvgNodeBounds,
  readFlowchartConnectorEndpointFromGeometry,
  readFlowchartNodeBounds
} from "./svg-geometry";

const FLOWCHART_MEMBER_SELECTOR = "g.node, g.icon-shape";
const FLOWCHART_DOM_ID_PATTERN = /(?:^|-)flowchart-([A-Za-z][A-Za-z0-9_]*)-\d+$/u;

export function annotateFlowchartElements(container: HTMLElement, elements: DiagramElement[]): void {
  const clusters = container.querySelectorAll<RenderedDiagramElement>("g.cluster");
  const groups = elements.filter((element) => element.kind === "group");
  groups.forEach((element) => {
    const cluster = readFlowchartCluster(clusters, element, groups);
    if (cluster === null) {return;}
    Array.from(cluster.children)
      .filter((target): target is RenderedDiagramElement => target.matches("rect, .cluster-label"))
      .forEach((target) => setDiagramElementDataset(target, element));
  });

  elements.filter((element) => element.kind === "node").forEach((element) => {
    const renderedElement = readFlowchartNode(container, element.id);

    if (renderedElement === null) {
      return;
    }

    setDiagramElementDataset(renderedElement, element);
  });

  const transitions = elements.filter((element) => element.kind === "transition");
  transitions.forEach((transition) => {
    annotateFlowchartTransition(container, transition, transitions);
  });
}

/* Mermaid drops class names from some shapes, such as icons and framed circles, but not the node id. */
function readFlowchartNode(container: HTMLElement, nodeId: string): RenderedDiagramElement | null {
  return container.querySelector<RenderedDiagramElement>(`.${createNodeClass(nodeId)}`) ??
    Array.from(container.querySelectorAll<RenderedDiagramElement>('g[id*="flowchart-"]'))
      .find((element) => element.id.replace(/^.*?flowchart-(.+)-\d+$/u, "$1") === nodeId) ?? null;
}

function readFlowchartCluster(
  clusters: NodeListOf<RenderedDiagramElement>,
  group: DiagramElement,
  groups: DiagramElement[]
): RenderedDiagramElement | null {
  if (group.renderId !== undefined) {
    return readExplicitFlowchartCluster(clusters, group.renderId, group);
  }
  return readTitleOnlyFlowchartCluster(clusters, group, groups);
}

function readExplicitFlowchartCluster(
  clusters: NodeListOf<RenderedDiagramElement>,
  sourceId: string,
  group: DiagramElement
): RenderedDiagramElement | null {
  const candidates = Array.from(clusters);
  return candidates.find((cluster) => cluster.getAttribute("id") === sourceId) ??
    candidates.find((cluster) => matchesFlowchartClusterTitle(cluster, group.label) &&
      matchesFlowchartClusterMembers(cluster, group.renderMemberIds ?? [])) ?? null;
}

function readTitleOnlyFlowchartCluster(
  clusters: NodeListOf<RenderedDiagramElement>,
  group: DiagramElement,
  groups: DiagramElement[]
): RenderedDiagramElement | null {
  const matching = Array.from(clusters).filter((cluster) => matchesFlowchartClusterTitle(cluster, group.label));
  const members = group.renderMemberIds ?? [];
  return members.length === 0
    ? readFlowchartClusterBySourceOrder(matching, groups, group)
    : readFlowchartClusterByMembers(matching, members);
}

function readFlowchartClusterByMembers(clusters: RenderedDiagramElement[], memberIds: string[]): RenderedDiagramElement | null {
  return clusters.find((cluster) => matchesFlowchartClusterMembers(cluster, memberIds)) ?? null;
}

function readFlowchartClusterBySourceOrder(
  matching: RenderedDiagramElement[],
  groups: DiagramElement[],
  group: DiagramElement
): RenderedDiagramElement | null {
  return matching[countPriorTitleOnlyGroups(groups, group)] ?? null;
}

function matchesFlowchartClusterMembers(cluster: Element, memberIds: string[]): boolean {
  const renderedIds = readContainedFlowchartMemberIds(cluster);
  return renderedIds.length === 0
    ? matchesFlowchartClusterGeometry(cluster, memberIds)
    : hasSameMemberIds(renderedIds, memberIds);
}

function readContainedFlowchartMemberIds(cluster: Element): string[] {
  return Array.from(cluster.querySelectorAll(FLOWCHART_MEMBER_SELECTOR), readFlowchartMemberId).filter(Boolean);
}

function readFlowchartMemberId(node: Element): string {
  const sourceClass = Array.from(node.classList).find((name) => name.startsWith(APP_NODE_CLASS_PREFIX));
  return sourceClass?.slice(APP_NODE_CLASS_PREFIX.length) ?? readUnclassedMemberId(node);
}

// Icon shapes carry no node class, so their Mermaid DOM id is the only link to the source id.
function readUnclassedMemberId(node: Element): string {
  return node.id.match(FLOWCHART_DOM_ID_PATTERN)?.[1] ?? readMemberTitle(node);
}

function readMemberTitle(node: Element): string {
  return normalizeTextContent(node.querySelector(":scope > title") ?? node);
}

function matchesFlowchartClusterGeometry(cluster: Element, memberIds: string[]): boolean {
  const svg = cluster.closest("svg");
  const boundary = cluster.querySelector(":scope > rect");
  if (svg === null || boundary === null) { return false; }
  const bounds = boundary.getBoundingClientRect();
  const renderedIds = Array.from(svg.querySelectorAll(FLOWCHART_MEMBER_SELECTOR))
    .filter((node) => isNodeCenterInside(node.getBoundingClientRect(), bounds))
    .map(readFlowchartMemberId).filter(Boolean);
  return hasSameMemberIds(renderedIds, memberIds);
}

function isNodeCenterInside(node: DOMRect, bounds: DOMRect): boolean {
  const centerX = node.left + node.width / 2;
  const centerY = node.top + node.height / 2;
  return Math.min(centerX - bounds.left, bounds.right - centerX, centerY - bounds.top, bounds.bottom - centerY) >= 0;
}

function hasSameMemberIds(first: string[], second: string[]): boolean {
  const firstSet = new Set(first);
  return firstSet.size === second.length && second.every((memberId) => firstSet.has(memberId));
}

function matchesFlowchartClusterTitle(cluster: Element, title: string): boolean {
  const label = cluster.querySelector(".cluster-label");
  return label !== null && normalizeTextContent(label).toLowerCase() === title.replace(/\s+/gu, " ").trim().toLowerCase();
}

function countPriorTitleOnlyGroups(groups: DiagramElement[], group: DiagramElement): number {
  return groups.slice(0, groups.indexOf(group)).filter(({ label, renderId }) => renderId === undefined && label === group.label).length;
}

function annotateFlowchartTransition(
  container: HTMLElement,
  transition: DiagramElement,
  transitions: DiagramElement[]
): void {
  const renderId = transition.renderId;
  if (renderId === undefined) {
    return;
  }

  readFlowchartTransitionTargets({ container, renderId, transition, transitions }).forEach((element) => {
    setDiagramElementDataset(element, transition);
    annotateFlowchartTransitionConnector(element, transition);
  });
}

function annotateFlowchartTransitionConnector(element: RenderedDiagramElement, transition: DiagramElement): void {
  if (!element.matches(FLOWCHART_CONNECTOR_SELECTOR)) {
    return;
  }

  element.dataset.connectorRole = "flow";
  setFlowchartTransitionEndpoint(element, "connectorSourceId", transition.renderSourceId);
  setFlowchartTransitionEndpoint(element, "connectorTargetId", transition.renderTargetId);
}

function readFlowchartTransitionTargets(input: {
  container: HTMLElement;
  renderId: string;
  transition: DiagramElement;
  transitions: DiagramElement[];
}): RenderedDiagramElement[] {
  const { container, renderId, transition, transitions } = input;
  const connectors = Array.from(container.querySelectorAll<RenderedDiagramElement>(FLOWCHART_CONNECTOR_SELECTOR));
  const labels = Array.from(container.querySelectorAll<RenderedDiagramElement>(".edgeLabel"));
  const nodeBounds = readFlowchartNodeBounds(container);
  const sameIdTransitions = transitions.filter((element) => element.renderId === renderId);
  const duplicateIndex = readFlowchartTransitionIndex(sameIdTransitions, transition);
  return [
    ...readFlowchartTransitionConnectors(connectors, { duplicateIndex, nodeBounds, renderId, transition }),
    ...readFlowchartTransitionLabels(labels, { duplicateIndex, renderId, sameIdTransitions })
  ];
}

function readFlowchartTransitionIndex(transitions: DiagramElement[], transition: DiagramElement): number {
  return [...transitions]
    .sort((left, right) => (left.renderOrder ?? 0) - (right.renderOrder ?? 0))
    .findIndex((element) => element.id === transition.id);
}

function readFlowchartTransitionConnectors(
  connectors: RenderedDiagramElement[],
  input: {
    duplicateIndex: number;
    nodeBounds: SvgNodeBounds[];
    renderId: string;
    transition: DiagramElement;
  }
): RenderedDiagramElement[] {
  const matching = connectors.filter((element) => hasFlowchartRenderId(element, input.renderId));
  if (matching.length < 2) {
    return matching;
  }

  const byEndpoints = matching.filter((element) =>
    hasFlowchartTransitionEndpoints(element, input.transition, input.nodeBounds)
  );
  return byEndpoints.length > 0
    ? byEndpoints
    : readOrdinalFlowchartTargets(matching, Math.min(input.duplicateIndex, matching.length - 1));
}

function readFlowchartTransitionLabels(
  labels: RenderedDiagramElement[],
  input: { duplicateIndex: number; renderId: string; sameIdTransitions: DiagramElement[] }
): RenderedDiagramElement[] {
  const matching = labels.filter(
    (element) => normalizeTextContent(element).length > 0 &&
      (hasFlowchartRenderId(element, input.renderId) || hasFlowchartLabelRenderId(element, input.renderId))
  );
  return input.sameIdTransitions.length < 2 ? matching : readOrdinalFlowchartTargets(matching, input.duplicateIndex);
}

function readOrdinalFlowchartTargets(
  elements: RenderedDiagramElement[],
  index: number
): RenderedDiagramElement[] {
  return elements.slice(index, index + 1);
}

function hasFlowchartTransitionEndpoints(
  element: RenderedDiagramElement,
  transition: DiagramElement,
  nodeBounds: SvgNodeBounds[]
): boolean {
  return hasFlowchartTransitionEndpointClasses(element, transition) ||
    hasFlowchartTransitionGeometry(element, transition, nodeBounds);
}

function hasFlowchartTransitionEndpointClasses(element: Element, transition: DiagramElement): boolean {
  return (
    element.classList.contains(`LS-${transition.renderSourceId}`) &&
    element.classList.contains(`LE-${transition.renderTargetId}`)
  );
}

function hasFlowchartTransitionGeometry(
  element: RenderedDiagramElement,
  transition: DiagramElement,
  nodeBounds: SvgNodeBounds[]
): boolean {
  const endpoint = readFlowchartConnectorEndpointFromGeometry(element as SVGElement, nodeBounds);
  return endpoint !== null && endpoint.sourceId === transition.renderSourceId &&
    endpoint.targetId === transition.renderTargetId;
}

function hasFlowchartRenderId(element: Element, renderId: string): boolean {
  return element.getAttribute("data-id") === renderId || element.getAttribute("id") === renderId;
}

function hasFlowchartLabelRenderId(element: Element, renderId: string): boolean {
  return Array.from(element.querySelectorAll("[data-id], [id]")).some((label) =>
    hasFlowchartRenderId(label, renderId)
  );
}
