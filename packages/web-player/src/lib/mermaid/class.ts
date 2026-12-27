import type { DiagramElement } from "@diagram-tour/core";

import {
  type RenderedDiagramElement,
  normalizeTextContent,
  setDiagramElementDataset
} from "./rendered-element";

export function annotateClassElements(container: HTMLElement, elements: DiagramElement[]): void {
  const renderedClassNodes = Array.from(
    container.querySelectorAll<RenderedDiagramElement>("svg.classDiagram g.node.default")
  );
  const classElements = elements.filter(isClassNodeElement);
  const memberElementGroups = groupClassMemberElements(elements);

  renderedClassNodes.forEach((renderedClassNode) => {
    const classLabel = readClassNodeLabel(renderedClassNode);
    const classElement = classElements.find((candidate) => candidate.label === classLabel);

    if (classElement === undefined) {
      return;
    }

    setDiagramElementDataset(renderedClassNode, classElement);
    annotateClassNodeMembers(renderedClassNode, memberElementGroups.get(classElement.id) ?? []);
  });
}

function annotateClassNodeMembers(
  renderedClassNode: RenderedDiagramElement,
  memberElements: DiagramElement[]
): void {
  const renderedMemberLabels = Array.from(
    renderedClassNode.querySelectorAll<RenderedDiagramElement>(".members-group .label, .methods-group .label")
  );

  memberElements.forEach((memberElement) => {
    const renderedMemberLabel = renderedMemberLabels.find(
      (candidate) => normalizeTextContent(candidate) === memberElement.label
    );

    if (renderedMemberLabel === undefined) {
      return;
    }

    setDiagramElementDataset(renderedMemberLabel, memberElement);
  });
}

function groupClassMemberElements(elements: DiagramElement[]): Map<string, DiagramElement[]> {
  const groups = new Map<string, DiagramElement[]>();

  elements.filter(isClassMemberElement).forEach((element) => {
    const classId = readClassMemberClassId(element.id);
    const group = groups.get(classId) ?? [];

    group.push(element);
    groups.set(classId, group);
  });

  return groups;
}

function isClassNodeElement(element: DiagramElement): boolean {
  return !isClassMemberElement(element);
}

function isClassMemberElement(element: DiagramElement): boolean {
  return element.id.includes(".");
}

function readClassMemberClassId(elementId: string): string {
  return elementId.slice(0, elementId.lastIndexOf("."));
}

function readClassNodeLabel(element: RenderedDiagramElement): string {
  return normalizeTextContent(element.querySelector(".label-group .label") ?? element);
}
