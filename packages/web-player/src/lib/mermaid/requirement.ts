import type Mermaid from "mermaid";
import type { DiagramElement } from "@diagram-tour/core";
import type { FocusGroup } from "$lib/focus-group";

import { type RenderedDiagramElement, setDiagramElementDataset } from "./rendered-element";

type RequirementEdgeData = { id: string };
type RequirementDiagramData = { edges: RequirementEdgeData[] };

type RequirementDatabasePrototype = {
  getData: (this: RequirementDatabase) => RequirementDiagramData;
};

type RequirementDatabase = object;
const requirementDatabasePrototypes = new WeakSet<object>();

export async function normalizeRequirementEdgeIds(mermaid: typeof Mermaid, source: string): Promise<void> {
  await mermaid.parse(source);
  const diagram = await mermaid.mermaidAPI.getDiagramFromText(source);
  const database = diagram.db as unknown as RequirementDatabase;
  const prototype = Object.getPrototypeOf(database) as RequirementDatabasePrototype;

  if (requirementDatabasePrototypes.has(prototype)) {
    return;
  }
  patchRequirementDatabase(prototype);
  requirementDatabasePrototypes.add(prototype);
}

function patchRequirementDatabase(prototype: RequirementDatabasePrototype): void {
  const getData = prototype.getData;
  prototype.getData = function () {
    const data = getData.call(this);
    return {
      ...data,
      edges: data.edges.map((edge, index) => ({
        ...edge,
        id: `diagram-tour-requirement-edge-${index}`
      }))
    };
  };
}

export function annotateRequirementElements(container: HTMLElement, elements: DiagramElement[]): void {
  elements.forEach((element) => {
    if (element.kind === "relationship") {
      annotateRequirementRelationship(container, element);
      return;
    }
    const node = Array.from(container.querySelectorAll<RenderedDiagramElement>("svg.requirementDiagram g.node"))
      .find((candidate) => candidate.id === element.id);
    if (node !== undefined) {
      setDiagramElementDataset(node, element);
    }
  });
}

function annotateRequirementRelationship(container: HTMLElement, relationship: DiagramElement): void {
  const renderId = relationship.renderId;
  if (renderId === undefined) {
    return;
  }
  const sourceId = relationship.renderSourceId as string;
  const targetId = relationship.renderTargetId as string;
  const paths = readRequirementRelationshipPaths({ container, renderId, sourceId, targetId });
  const label = readRequirementRelationshipLabel(container, renderId);
  annotateRequirementRelationshipTargets(paths, label, relationship);
}

function readRequirementRelationshipPaths(input: {
  container: HTMLElement;
  renderId: string;
  sourceId: string;
  targetId: string;
}): SVGElement[] {
  const { container, renderId, sourceId, targetId } = input;
  const pathIds = sourceId === targetId
    ? [renderId, `${sourceId}-cyclic-special-1`, `${sourceId}-cyclic-special-2`]
    : [renderId];
  return Array.from(container.querySelectorAll<SVGElement>("svg.requirementDiagram .edgePaths > path"))
    .filter((candidate) => pathIds.includes(candidate.id));
}

function annotateRequirementRelationshipTargets(
  paths: SVGElement[],
  label: SVGElement | undefined,
  relationship: DiagramElement
): void {
  if (paths.length === 0 || label === undefined) {
    return;
  }
  paths.forEach((path) => {
    setDiagramElementDataset(path, relationship);
    path.dataset.requirementSourceId = relationship.renderSourceId as string;
    path.dataset.requirementTargetId = relationship.renderTargetId as string;
  });
  setDiagramElementDataset(label, relationship);
  label.dataset.requirementSourceId = relationship.renderSourceId as string;
  label.dataset.requirementTargetId = relationship.renderTargetId as string;
}

function readRequirementRelationshipLabel(container: HTMLElement, renderId: string): SVGElement | undefined {
  return Array.from(container.querySelectorAll<SVGElement>("svg.requirementDiagram .edgeLabels > .edgeLabel"))
    .find((candidate) => Array.from(candidate.querySelectorAll<SVGElement>(".label[data-id]"))
      .some((label) => label.getAttribute("data-id") === renderId));
}

export function setRequirementRelationshipContext(container: HTMLElement, focusGroup: FocusGroup): void {
  const nodes = Array.from(container.querySelectorAll<SVGElement>("svg.requirementDiagram g.node"));
  nodes.forEach((node) => node.removeAttribute("data-requirement-context"));
  if (focusGroup.mode === "empty") {
    return;
  }
  const focusedRelationships = Array.from(
    container.querySelectorAll<SVGElement>('svg.requirementDiagram [data-diagram-element-kind="relationship"]')
  ).filter((element) => focusGroup.elementIds.includes(element.dataset.diagramElementId as string));
  focusedRelationships.forEach((relationship) => markRequirementEndpoints(nodes, relationship));
}

function markRequirementEndpoints(nodes: SVGElement[], relationship: SVGElement): void {
  const endpointIds = [relationship.dataset.requirementSourceId, relationship.dataset.requirementTargetId];
  nodes.filter((node) => endpointIds.includes(node.id)).forEach((node) => {
    node.dataset.requirementContext = "true";
  });
}
