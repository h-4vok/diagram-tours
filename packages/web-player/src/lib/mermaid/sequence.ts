import type { DiagramElement } from "@diagram-tour/core";
import type { FocusGroup } from "$lib/focus-group";

import {
  MESSAGE_MARKER_ATTRIBUTES,
  cloneMessageMarker,
  readExistingClonedMarker,
  readLineMarkerElement
} from "./markers";
import {
  type RenderedDiagramElement,
  normalizeTextContent,
  setAuxiliaryDiagramElementDataset,
  setDiagramElementDataset
} from "./rendered-element";

export function annotateSequenceElements(container: HTMLElement, elements: DiagramElement[]): void {
  const participants = elements.filter((element) => element.kind === "participant");
  const messages = elements.filter((element) => element.kind === "message");

  annotateSequenceParticipants(container, participants);
  annotateSequenceMessages(container, messages);
}

export function setSequenceEndpointContext(container: HTMLElement, focusGroup: FocusGroup): void {
  const participants = container.querySelectorAll<SVGElement>('[data-diagram-element-kind="participant"]');
  const lifelines = Array.from(container.querySelectorAll<SVGElement>(".actor-line"));
  const endpointNames = Array.from(container.querySelectorAll<SVGElement>("line[data-diagram-element-kind='message']"))
    .filter((line) => focusGroup.elementIds.includes(line.dataset.diagramElementId as string))
    .flatMap((line) => [readNearestLifeline(lifelines, line, "x1"), readNearestLifeline(lifelines, line, "x2")]);

  participants.forEach((participant) => {
    participant.toggleAttribute("data-focus-endpoint", endpointNames.includes(participant.dataset.diagramElementId));
  });
}

function readNearestLifeline(
  lifelines: SVGElement[],
  line: SVGElement,
  end: "x1" | "x2"
): string | null | undefined {
  const readDistance = (lifeline: SVGElement) =>
    Math.abs(Number(lifeline.getAttribute("x1")) - Number(line.getAttribute(end)));

  return [...lifelines].sort((left, right) => readDistance(left) - readDistance(right)).at(0)?.getAttribute("name");
}

function annotateSequenceParticipants(container: HTMLElement, participants: DiagramElement[]): void {
  participants.forEach((participant) => {
    readSequenceParticipantTargets(container, participant.id).forEach((element) => {
      setDiagramElementDataset(element, participant);
    });
  });
}

function annotateSequenceMessages(container: HTMLElement, messages: DiagramElement[]): void {
  const textElements = Array.from(container.querySelectorAll<RenderedDiagramElement>(".messageText"));
  const lineElements = Array.from(
    container.querySelectorAll<RenderedDiagramElement>(".messageLine0, .messageLine1")
  );
  let searchIndex = 0;

  for (const message of messages) {
    const textIndex = findSequenceMessageTextIndex(textElements, message.id, searchIndex);

    if (textIndex === -1) {
      continue;
    }

    searchIndex = textIndex + 1;
    removeSequenceMessageTag(textElements[textIndex]!, message.id);
    setDiagramElementDataset(textElements[textIndex]!, message);
    setSequenceMessageLineDataset(lineElements.at(textIndex), message);
  }
}

function setSequenceMessageLineDataset(
  lineElement: RenderedDiagramElement | undefined,
  message: DiagramElement
): void {
  if (lineElement !== undefined) {
    setDiagramElementDataset(lineElement, message);
    annotateSequenceMessageMarkers(lineElement, message);
  }
}

function annotateSequenceMessageMarkers(
  lineElement: RenderedDiagramElement,
  message: DiagramElement
): void {
  if (!(lineElement instanceof SVGElement)) {
    return;
  }

  for (const attributeName of MESSAGE_MARKER_ATTRIBUTES) {
    annotateSequenceMessageMarker(lineElement, attributeName, message);
  }
}

function annotateSequenceMessageMarker(
  lineElement: SVGElement,
  attributeName: (typeof MESSAGE_MARKER_ATTRIBUTES)[number],
  message: DiagramElement
): void {
  const markerElement = readLineMarkerElement(lineElement, attributeName);

  if (markerElement === null) {
    return;
  }

  const clonedMarker = readOrCloneMessageMarker(markerElement, message.id);

  annotateMessageMarker(clonedMarker, message);
  lineElement.setAttribute(attributeName, `url(#${clonedMarker.id})`);
}

function readOrCloneMessageMarker(markerElement: SVGMarkerElement, messageId: string): SVGMarkerElement {
  const clonedMarkerId = createMessageMarkerId(markerElement.id, messageId);
  const existingClone = readExistingClonedMarker(markerElement, clonedMarkerId);

  if (existingClone !== null) {
    return existingClone;
  }

  return cloneMessageMarker(markerElement, clonedMarkerId);
}

function createMessageMarkerId(markerId: string, messageId: string): string {
  return `${markerId}-${messageId}`;
}

function annotateMessageMarker(markerElement: SVGMarkerElement, message: DiagramElement): void {
  setDiagramElementDataset(markerElement, message);
  setAuxiliaryDiagramElementDataset(markerElement);
  markerElement
    .querySelectorAll<RenderedDiagramElement>("path, line, polygon, polyline, circle, ellipse")
    .forEach((element) => {
      setDiagramElementDataset(element, message);
      setAuxiliaryDiagramElementDataset(element);
    });
}

function readSequenceParticipantTargets(container: HTMLElement, participantId: string): RenderedDiagramElement[] {
  return Array.from(container.querySelectorAll<RenderedDiagramElement>(`[name="${participantId}"]`)).filter(
    (element) => isSequenceParticipantTarget(element)
  );
}

function isSequenceParticipantTarget(element: RenderedDiagramElement): boolean {
  return element.matches(".actor-top, .actor-bottom") || element.closest(".actor-top, .actor-bottom") !== null;
}

function findSequenceMessageTextIndex(
  textElements: RenderedDiagramElement[],
  messageId: string,
  startIndex: number
): number {
  const marker = `[${messageId}]`;

  for (let index = startIndex; index < textElements.length; index += 1) {
    if (normalizeTextContent(textElements[index]).startsWith(marker)) {
      return index;
    }
  }

  return -1;
}

function removeSequenceMessageTag(element: RenderedDiagramElement, messageId: string): void {
  const marker = `[${messageId}]`;
  const textNodes = readSequenceMessageTextNodes(element);
  const text = textNodes.map((node) => node.textContent!).join("");
  const markerEnd = text.indexOf(marker) + marker.length;
  const messageLabel = text.slice(markerEnd);
  const removeCount = markerEnd + messageLabel.length - messageLabel.trimStart().length;

  removeSequenceTextPrefix(textNodes, removeCount);
}

function readSequenceMessageTextNodes(element: RenderedDiagramElement): Text[] {
  const textWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let textNode = textWalker.nextNode();

  while (textNode !== null) {
    textNodes.push(textNode as Text);
    textNode = textWalker.nextNode();
  }
  return textNodes;
}

function removeSequenceTextPrefix(textNodes: Text[], characterCount: number): void {
  let remainingCharacters = characterCount;

  textNodes.forEach((textNode) => {
    const text = textNode.textContent!;
    const removedCharacters = Math.min(text.length, remainingCharacters);

    textNode.textContent = text.slice(removedCharacters);
    remainingCharacters -= removedCharacters;
  });
}
