import type { DiagramElement } from "@diagram-tour/core";

import {
  type RenderedDiagramElement,
  normalizeTextContent,
  setDiagramElementDataset
} from "./rendered-element";

const STATE_GROUP_SELECTOR = "g.statediagram-state, g.statediagram-cluster, g.stateGroup";

export function annotateStateDiagramElements(container: HTMLElement, elements: DiagramElement[]): void {
  const stateElements = elements.filter((element) => element.kind === "state");
  const stateGroups = Array.from(
    container.querySelectorAll<RenderedDiagramElement>(STATE_GROUP_SELECTOR)
  );

  const matchedGroups = new Set<RenderedDiagramElement>();
  stateElements.forEach((element) => annotateRenderedState(stateGroups, matchedGroups, element));
  annotateStateTransitions({
    container,
    stateGroups,
    states: stateElements,
    transitions: elements.filter((element) => element.kind === "transition")
  });
}

function annotateRenderedState(
  stateGroups: RenderedDiagramElement[],
  matchedGroups: Set<RenderedDiagramElement>,
  element: DiagramElement
): void {
  const group = stateGroups.find((candidate) => !matchedGroups.has(candidate) && hasRenderedStateId(candidate, element)) ??
    stateGroups.find((candidate) => !matchedGroups.has(candidate) && hasRenderedStateLabel(candidate, element.label));

  if (group !== undefined) {
    setDiagramElementDataset(group, element);
    matchedGroups.add(group);
  }
}

function hasRenderedStateLabel(group: RenderedDiagramElement, label: string): boolean {
  return Array.from(group.querySelectorAll<RenderedDiagramElement>("text, foreignObject, .nodeLabel")).some(
    (text) => normalizeTextContent(text) === label && text.closest(STATE_GROUP_SELECTOR) === group
  );
}

function hasRenderedStateId(group: RenderedDiagramElement, element: DiagramElement): boolean {
  return hasStateGroupId(group.id, element.renderId) || group.getAttribute("data-id") === element.renderId;
}

function hasStateGroupId(renderedId: string, alias: string | undefined): boolean {
  if (alias === undefined) {return false;}
  const stateId = `state-${alias}`;

  return renderedId === stateId || hasNumberedStateId(renderedId, stateId);
}

function hasNumberedStateId(renderedId: string, stateId: string): boolean {
  const suffix = renderedId.slice(stateId.length);

  return renderedId.startsWith(`${stateId}-`) && /^\d+$/u.test(suffix.slice(1));
}

function annotateStateTransitions(input: {
  container: HTMLElement;
  stateGroups: RenderedDiagramElement[];
  states: DiagramElement[];
  transitions: DiagramElement[];
}): void {
  input.transitions.forEach((transition) => {
    const edgeId = readStateTransitionEdgeId({
      stateGroups: input.stateGroups,
      states: input.states,
      transition
    });
    const paths = readStateTransitionPaths(input.container, edgeId);

    paths.forEach((path) => setDiagramElementDataset(path, transition));

    const label = readStateTransitionLabel(input.container, edgeId);
    if (label !== null) {
      setDiagramElementDataset(label, transition);
    }
  });
}

function readStateTransitionEdgeId(input: {
  stateGroups: RenderedDiagramElement[];
  states: DiagramElement[];
  transition: DiagramElement;
}): string | undefined {
  const { transition } = input;
  if (transition.renderOrder === undefined) {return undefined;}
  return transition.renderSourceId === transition.renderTargetId
    ? readSelfTransitionEdgeId(input)
    : `edge${transition.renderOrder}`;
}

function readSelfTransitionEdgeId(input: {
  stateGroups: RenderedDiagramElement[];
  states: DiagramElement[];
  transition: DiagramElement;
}): string | undefined {
  const sourceState = input.states.find((state) => state.id === input.transition.renderSourceId);
  if (sourceState === undefined) {
    return undefined;
  }
  return readSelfTransitionEdgeIdForState(input.stateGroups, sourceState);
}

function readSelfTransitionEdgeIdForState(
  stateGroups: RenderedDiagramElement[],
  state: DiagramElement
): string | undefined {
  if (state.renderId === undefined) {
    return undefined;
  }

  return stateGroups.some((group) => hasRenderedStateId(group, state))
    ? `${state.renderId}-cyclic-special-mid`
    : undefined;
}

function readStateTransitionPaths(container: HTMLElement, edgeId: string | undefined): SVGElement[] {
  if (edgeId === undefined) {return [];}

  const loopMarker = "-cyclic-special-mid";
  const loopPrefix = edgeId.endsWith(loopMarker) ? edgeId.slice(0, -loopMarker.length) : undefined;

  return Array.from(container.querySelectorAll<SVGElement>("path[data-id]"))
    .filter((path) => isStateTransitionPath(path, edgeId, loopPrefix));
}

function isStateTransitionPath(path: SVGElement, edgeId: string, loopPrefix: string | undefined): boolean {
  if (path.classList.contains("note-edge")) {return false;}
  const pathId = path.getAttribute("data-id");

  return pathId === edgeId || hasStateLoopPathId(pathId, loopPrefix);
}

function hasStateLoopPathId(pathId: string | null, loopPrefix: string | undefined): boolean {
  return loopPrefix !== undefined && pathId?.startsWith(`${loopPrefix}-cyclic-special-`) === true;
}

function readStateTransitionLabel(container: HTMLElement, edgeId: string | undefined): RenderedDiagramElement | null {
  if (edgeId === undefined) {return null;}

  return Array.from(container.querySelectorAll<RenderedDiagramElement>(".edgeLabel > .label[data-id]"))
    .find((label) => label.getAttribute("data-id") === edgeId) ?? null;
}
