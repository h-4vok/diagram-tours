import type { DiagramElement } from "@diagram-tour/core";

import {
  type RenderedDiagramElement,
  normalizeTextContent,
  setDiagramElementDataset,
  setFlowchartTransitionEndpoint
} from "./rendered-element";

const ER_ENTITY_SELECTOR = "svg .nodes .node";
const ER_RELATIONSHIP_SELECTOR = "svg .edgePaths .relationshipLine";

export function annotateEntityRelationshipElements(container: HTMLElement, elements: DiagramElement[]): void {
  const renderedEntities = Array.from(container.querySelectorAll<RenderedDiagramElement>(ER_ENTITY_SELECTOR));
  const entities = elements.filter((element) => element.kind === "node");
  const relationships = elements.filter((element) => element.kind === "relationship");
  const renderedRelationships = Array.from(
    container.querySelectorAll<RenderedDiagramElement>(ER_RELATIONSHIP_SELECTOR)
  );
  const entityTargets = new Map(entities.map((entity) => [
    entity.id,
    renderedEntities.find((rendered) => isRenderedEntity(rendered, entity.id))
  ]));
  entities.forEach((entity) => annotateEntityRelationshipNode(entityTargets.get(entity.id), entity, elements));
  relationships.forEach((relationship) => annotateMatchingRelationship({
    container,
    connectors: renderedRelationships,
    entityTargets,
    relationship
  }));
}

function annotateMatchingRelationship(input: {
  connectors: RenderedDiagramElement[];
  container: HTMLElement;
  entityTargets: Map<string, RenderedDiagramElement | undefined>;
  relationship: DiagramElement;
}): void {
  const { connectors: renderedConnectors, container, entityTargets, relationship } = input;
  const connectors = readEntityRelationshipConnectors({ connectors: renderedConnectors, entityTargets, relationship });
  const label = readEntityRelationshipLabel(container, connectors, relationship);
  if (hasMatchingRelationshipTargets({ connectors, entityTargets, label, relationship })) {
    connectors.forEach((connector) => annotateEntityRelationshipConnector(connector, relationship));
    if (label !== undefined) {
      setDiagramElementDataset(label, relationship);
    }
  }
}

function hasMatchingRelationshipTargets(input: {
  connectors: RenderedDiagramElement[];
  entityTargets: Map<string, RenderedDiagramElement | undefined>;
  label: RenderedDiagramElement | undefined;
  relationship: DiagramElement;
}): boolean {
  return hasMatchingEntityRelationshipLabel(input.relationship, input.label) &&
    hasMatchingEntityRelationshipSemantics(input.relationship, input.connectors, input.entityTargets);
}

function hasMatchingEntityRelationshipLabel(
  relationship: DiagramElement,
  label: RenderedDiagramElement | undefined
): boolean {
  return !hasEntityRelationshipRole(relationship.renderLabel) || label !== undefined;
}

function hasEntityRelationshipRole(label: string | undefined): label is string {
  return label !== undefined && label.length > 0;
}

function hasMatchingEntityRelationshipSemantics(
  relationship: DiagramElement,
  connectors: RenderedDiagramElement[],
  entityTargets: Map<string, RenderedDiagramElement | undefined>
): boolean {
  if (!hasRelationshipSemanticMetadata(relationship)) {
    return true;
  }
  const edgeId = readEntityRelationshipEdgeId(entityTargets, relationship);
  return edgeId !== null && hasMatchingEntityRelationshipIdentity(relationship, connectors, edgeId);
}

function hasRelationshipSemanticMetadata(relationship: DiagramElement): boolean {
  return relationship.renderLinkType !== undefined && relationship.renderSourceCardinality !== undefined &&
    relationship.renderTargetCardinality !== undefined;
}

function hasMatchingEntityRelationshipIdentity(
  relationship: DiagramElement,
  connectors: RenderedDiagramElement[],
  edgeId: string
): boolean {
  return relationship.renderSourceId === relationship.renderTargetId
    ? hasMatchingEntityRelationshipLoopSemantics(relationship, connectors, edgeId)
    : hasMatchingEntityRelationshipConnector(relationship, connectors, edgeId);
}

function hasMatchingEntityRelationshipConnector(
  relationship: DiagramElement,
  connectors: RenderedDiagramElement[],
  edgeId: string
): boolean {
  const connector = connectors.find((candidate) => candidate.getAttribute("data-id") === edgeId);
  if (connector === undefined) {
    return false;
  }
  return hasMatchingRelationshipCardinalities(relationship, connector) &&
    hasEntityRelationshipLinkType(connector, relationship.renderLinkType!);
}

function hasMatchingRelationshipCardinalities(relationship: DiagramElement, connector: RenderedDiagramElement): boolean {
  return hasEntityRelationshipCardinality(connector, "marker-start", relationship.renderSourceCardinality!) &&
    hasEntityRelationshipCardinality(connector, "marker-end", relationship.renderTargetCardinality!);
}

function hasMatchingEntityRelationshipLoopSemantics(
  relationship: DiagramElement,
  connectors: RenderedDiagramElement[],
  edgeId: string
): boolean {
  const prefix = edgeId.slice(0, -"mid".length);
  const pair = readLoopConnectorPair(connectors, prefix);
  if (pair === null) {
    return false;
  }
  return hasMatchingLoopCardinalities(relationship, pair.start, pair.end) &&
    hasMatchingLoopLinkType(connectors, relationship);
}

function readLoopConnectorPair(
  connectors: RenderedDiagramElement[],
  prefix: string
): { end: RenderedDiagramElement; start: RenderedDiagramElement } | null {
  const start = connectors.find((connector) => connector.getAttribute("data-id") === `${prefix}1`);
  const end = connectors.find((connector) => connector.getAttribute("data-id") === `${prefix}2`);
  return start === undefined || end === undefined ? null : { end, start };
}

function hasMatchingLoopLinkType(connectors: RenderedDiagramElement[], relationship: DiagramElement): boolean {
  return connectors.every((connector) => hasEntityRelationshipLinkType(connector, relationship.renderLinkType!));
}

function hasMatchingLoopCardinalities(
  relationship: DiagramElement,
  start: RenderedDiagramElement,
  end: RenderedDiagramElement
): boolean {
  return hasEntityRelationshipCardinality(start, "marker-start", relationship.renderSourceCardinality!) &&
    hasEntityRelationshipCardinality(end, "marker-end", relationship.renderTargetCardinality!);
}

function hasEntityRelationshipCardinality(
  connector: RenderedDiagramElement,
  attribute: "marker-end" | "marker-start",
  cardinality: string
): boolean {
  const marker = connector.getAttribute(attribute) ?? "";
  const markerName = readMarkerName(cardinality);
  if (markerName === "") {
    return marker.length === 0;
  }
  return marker.includes(`-${markerName}${readMarkerSuffix(attribute)}`);
}

function readMarkerName(cardinality: string): string {
  return ({
    one: "onlyOne",
    "zero-or-one": "zeroOrOne",
    "zero-or-more": "zeroOrMore",
    "one-or-more": "oneOrMore",
    unknown: ""
  } as Record<string, string>)[cardinality]!;
}

function readMarkerSuffix(attribute: "marker-end" | "marker-start"): string {
  return attribute === "marker-start" ? "Start" : "End";
}

function hasEntityRelationshipLinkType(connector: RenderedDiagramElement, linkType: string): boolean {
  const pattern = linkType === "identifying" ? "edge-pattern-solid" : "edge-pattern-dashed";
  return connector.classList.contains(pattern);
}

function readEntityRelationshipConnectors(input: {
  connectors: RenderedDiagramElement[];
  entityTargets: Map<string, RenderedDiagramElement | undefined>;
  relationship: DiagramElement;
}): RenderedDiagramElement[] {
  const edgeId = readEntityRelationshipEdgeId(input.entityTargets, input.relationship);
  if (edgeId === null) {
    return [];
  }
  const loopPrefix = edgeId.endsWith("-cyclic-special-mid")
    ? edgeId.slice(0, -"mid".length)
    : undefined;
  return input.connectors.filter((candidate) => isEntityRelationshipConnector(candidate, edgeId, loopPrefix));
}

function isEntityRelationshipConnector(
  candidate: RenderedDiagramElement,
  edgeId: string,
  loopPrefix: string | undefined
): boolean {
  const candidateId = candidate.getAttribute("data-id");
  return candidateId === edgeId || hasEntityRelationshipLoopPrefix(candidateId, loopPrefix);
}

function hasEntityRelationshipLoopPrefix(candidateId: string | null, loopPrefix: string | undefined): boolean {
  return loopPrefix !== undefined && candidateId?.startsWith(loopPrefix) === true;
}

function readEntityRelationshipEdgeId(
  entityTargets: Map<string, RenderedDiagramElement | undefined>,
  relationship: DiagramElement
): string | null {
  const source = entityTargets.get(relationship.renderSourceId!);
  const target = entityTargets.get(relationship.renderTargetId!);
  if (source === undefined || target === undefined) {
    return null;
  }
  return createEntityRelationshipEdgeId(source, target, relationship.renderOrder!);
}

function createEntityRelationshipEdgeId(
  source: RenderedDiagramElement,
  target: RenderedDiagramElement,
  renderOrder: number
): string {
  return source.id === target.id
    ? `${source.id}-cyclic-special-mid`
    : `id_${source.id}_${target.id}_${renderOrder}`;
}

function isRenderedEntity(rendered: RenderedDiagramElement, sourceId: string): boolean {
  const prefix = `entity-${sourceId}-`;
  const renderedId = rendered.id;
  const suffix = renderedId.slice(prefix.length);
  return renderedId.startsWith(prefix) && /^\d+$/u.test(suffix);
}

function readEntityRelationshipLabel(
  container: HTMLElement,
  connectors: RenderedDiagramElement[],
  relationship: DiagramElement
): RenderedDiagramElement | undefined {
  const expectedId = readEntityRelationshipEdgeIdFromRelationship(relationship, connectors);
  if (expectedId === null) {
    return undefined;
  }
  return Array.from(container.querySelectorAll<RenderedDiagramElement>("svg .edgeLabels .label[data-id]"))
    .find((label) => label.getAttribute("data-id") === expectedId);
}

function readEntityRelationshipEdgeIdFromRelationship(
  relationship: DiagramElement,
  connectors: RenderedDiagramElement[]
): string | null {
  if (connectors.length === 0) {
    return null;
  }
  if (relationship.renderSourceId === relationship.renderTargetId) {
    return readEntityRelationshipLoopLabelId(connectors);
  }
  return connectors[0]!.getAttribute("data-id");
}

function readEntityRelationshipLoopLabelId(connectors: RenderedDiagramElement[]): string | null {
  const labelConnector = connectors.find((connector) =>
    connector.getAttribute("data-id")?.endsWith("-cyclic-special-mid")
  );
  return labelConnector?.getAttribute("data-id") ?? null;
}

function annotateEntityRelationshipNode(
  renderedEntity: RenderedDiagramElement | undefined,
  entity: DiagramElement,
  elements: DiagramElement[]
): void {
  if (renderedEntity === undefined) {
    return;
  }

  setDiagramElementDataset(renderedEntity, entity);
  elements
    .filter((element) => element.kind === "attribute" && element.renderSourceId === entity.id)
    .forEach((attribute) => annotateEntityRelationshipAttribute(renderedEntity, attribute));
}

function annotateEntityRelationshipAttribute(
  renderedEntity: RenderedDiagramElement,
  attribute: DiagramElement
): void {
  const renderedNames = Array.from(renderedEntity.querySelectorAll<RenderedDiagramElement>("g.attribute-name"));
  const renderedName = readEntityRelationshipAttributeName(renderedNames, attribute);
  const index = renderedNames.indexOf(renderedName!);
  if (index < 0) {
    return;
  }

  annotateEntityRelationshipAttributeColumns(renderedEntity, attribute, index);
  annotateEntityRelationshipAttributeRow(renderedEntity, attribute, index);
}

function readEntityRelationshipAttributeName(
  renderedNames: RenderedDiagramElement[],
  attribute: DiagramElement
): RenderedDiagramElement | undefined {
  const matches = renderedNames.filter((element) => normalizeTextContent(element) === attribute.renderTargetId);
  return matches.at(attribute.renderOrder ?? 0) as RenderedDiagramElement | undefined;
}

function annotateEntityRelationshipAttributeColumns(
  renderedEntity: RenderedDiagramElement,
  attribute: DiagramElement,
  index: number
): void {
  ["attribute-type", "attribute-name", "attribute-keys", "attribute-comment"].forEach((className) => {
    const target = renderedEntity.querySelectorAll<RenderedDiagramElement>(`g.${className}`).item(index) as
      | RenderedDiagramElement
      | null;
    if (target !== null) {
      setDiagramElementDataset(target, attribute);
    }
  });
}

function annotateEntityRelationshipAttributeRow(
  renderedEntity: RenderedDiagramElement,
  attribute: DiagramElement,
  index: number
): void {
  const row = renderedEntity.querySelectorAll<RenderedDiagramElement>(".row-rect-even, .row-rect-odd").item(index) as
    | RenderedDiagramElement
    | null;
  if (row !== null) {
    setDiagramElementDataset(row, attribute);
  }
}

function annotateEntityRelationshipConnector(
  renderedConnector: RenderedDiagramElement | undefined,
  relationship: DiagramElement
): void {
  if (renderedConnector !== undefined) {
    setDiagramElementDataset(renderedConnector, relationship);
    renderedConnector.dataset.connectorRole = "flow";
    setFlowchartTransitionEndpoint(renderedConnector, "connectorSourceId", relationship.renderSourceId);
    setFlowchartTransitionEndpoint(renderedConnector, "connectorTargetId", relationship.renderTargetId);
  }
}
