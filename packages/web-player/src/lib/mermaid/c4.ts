import type { DiagramElement } from "@diagram-tour/core";

import {
  type RenderedDiagramElement,
  normalizeTextContent,
  setDiagramElementDataset
} from "./rendered-element";

export function annotateC4Elements(container: HTMLElement, elements: DiagramElement[]): void {
  const context = {
    boundaries: Array.from(container.querySelectorAll<RenderedDiagramElement>("g"))
      .filter((group) => group.querySelector("rect") !== null),
    labels: Array.from(container.querySelectorAll<RenderedDiagramElement>("svg text")),
    matched: new Set<RenderedDiagramElement>(),
    relations: Array.from(container.querySelectorAll<RenderedDiagramElement>("svg [marker-end], svg [marker-start]")),
    shapes: Array.from(container.querySelectorAll<RenderedDiagramElement>(".person-man"))
  };
  elements.forEach((element) => annotateC4Element(element, context));
  centerC4KindLabels(container);
}

/* Mermaid squeezes "<<person>>" into a width it knows only for its own font. */
function centerC4KindLabels(container: HTMLElement): void {
  container.querySelectorAll("text[textLength]").forEach((label) => {
    label.setAttribute("x", String(Number(label.getAttribute("x")) + Number(label.getAttribute("textLength")) / 2));
    label.setAttribute("text-anchor", "middle");
    label.removeAttribute("textLength");
  });
}

function annotateC4Element(element: DiagramElement, context: {
  boundaries: RenderedDiagramElement[];
  labels: RenderedDiagramElement[];
  matched: Set<RenderedDiagramElement>;
  relations: RenderedDiagramElement[];
  shapes: RenderedDiagramElement[];
}): void {
  if (element.kind === "relationship") {
    return annotateC4Relationship(element, context);
  }
  annotateC4Shape(element, context);
}

function annotateC4Shape(element: DiagramElement, context: {
  boundaries: RenderedDiagramElement[];
  matched: Set<RenderedDiagramElement>;
  shapes: RenderedDiagramElement[];
}): void {
  const candidates = element.kind === "group" ? context.boundaries : context.shapes;
  const target = readC4Target(candidates, element, context.matched);
  if (target === undefined) {
    return;
  }
  context.matched.add(target);
  setDiagramElementDataset(target, element);
}

function readC4Target(candidates: RenderedDiagramElement[], element: DiagramElement, matched: Set<RenderedDiagramElement>): RenderedDiagramElement | undefined {
  const orderedCandidates = readC4ScopeCandidates(readC4Candidates(candidates, element), element);
  return readC4IdentityTarget(orderedCandidates, element, matched) ?? readC4SourceTarget(orderedCandidates, element, matched) ??
    readC4LabelTarget(orderedCandidates, element, matched);
}

function readC4ScopeCandidates(candidates: RenderedDiagramElement[], element: DiagramElement): RenderedDiagramElement[] {
  return element.renderParentId === undefined
    ? candidates.filter((candidate) => !isInsideMappedC4Boundary(candidate))
    : readC4ParentCandidates(candidates, element.renderParentId);
}

function readC4ParentCandidates(candidates: RenderedDiagramElement[], parentId: string): RenderedDiagramElement[] {
  const boundary = readC4ParentBoundary(candidates, parentId);
  return candidates.filter((candidate) => isInC4ParentBoundary(boundary, candidate));
}

function readC4ParentBoundary(candidates: RenderedDiagramElement[], parentId: string): Element | null {
  if (candidates.length === 0) { return null; }
  const svg = candidates[0]!.closest("svg");
  return svg === null ? null : svg.querySelector(`[data-node-id="boundary-${parentId}"], [data-node-id="deployment-${parentId}"]`);
}

function isInC4ParentBoundary(boundary: Element | null, candidate: RenderedDiagramElement): boolean {
  return boundary !== null && containsC4Element(boundary, candidate);
}

function isInsideMappedC4Boundary(candidate: Element): boolean {
  return Array.from(candidate.closest("svg")?.querySelectorAll("[data-node-id^='boundary-'], [data-node-id^='deployment-']") ?? [])
    .some((boundary) => containsC4Element(boundary, candidate));
}

function containsC4Element(boundary: Element, candidate: Element): boolean {
  const rect = boundary.querySelector("rect")!;
  if (!hasC4BoundaryBounds(rect)) { return false; }
  return isInsideC4Boundary(rect, candidate);
}

function hasC4BoundaryBounds(rect: Element): boolean {
  const bounds = rect.getBoundingClientRect();
  return bounds.width > 0 && bounds.height > 0;
}

function isInsideC4Boundary(rect: Element, candidate: Element): boolean {
  const bounds = rect.getBoundingClientRect();
  const target = candidate.getBoundingClientRect();
  return isInsideC4HorizontalBoundary(bounds, target) && isInsideC4VerticalBoundary(bounds, target);
}

function isInsideC4HorizontalBoundary(bounds: DOMRect, target: DOMRect): boolean {
  return bounds.left <= target.left && bounds.right >= target.right;
}

function isInsideC4VerticalBoundary(bounds: DOMRect, target: DOMRect): boolean {
  return bounds.top <= target.top && bounds.bottom >= target.bottom;
}

function readC4Candidates(candidates: RenderedDiagramElement[], element: DiagramElement): RenderedDiagramElement[] {
  return element.kind === "group" ? readC4BoundaryOrder(candidates) : candidates;
}

function readC4IdentityTarget(candidates: RenderedDiagramElement[], element: DiagramElement, matched: Set<RenderedDiagramElement>): RenderedDiagramElement | undefined {
  return candidates.find((candidate) => !matched.has(candidate) && matchesC4FullIdentity(candidate, element));
}

function readC4SourceTarget(candidates: RenderedDiagramElement[], element: DiagramElement, matched: Set<RenderedDiagramElement>): RenderedDiagramElement | undefined {
  return candidates.find((candidate) => !matched.has(candidate) && matchesC4SourceIdentity(candidate, element));
}

function readC4LabelTarget(candidates: RenderedDiagramElement[], element: DiagramElement, matched: Set<RenderedDiagramElement>): RenderedDiagramElement | undefined {
  if (element.renderIdentity !== undefined) { return undefined; }
  return candidates.find((candidate) => !matched.has(candidate) && normalizeC4IdentityText(matchesC4IdentityText(candidate)) === normalizeC4IdentityText(element.label));
}

function readC4BoundaryOrder(candidates: RenderedDiagramElement[]): RenderedDiagramElement[] {
  return candidates.slice().sort((left, right) => compareC4BoundaryStructure(left, right, candidates));
}

function compareC4BoundaryStructure(left: Element, right: Element, candidates: Element[]): number {
  const leftRect = left.querySelector("rect")!.getBoundingClientRect();
  const rightRect = right.querySelector("rect")!.getBoundingClientRect();
  if (containsC4Boundary(leftRect, rightRect)) { return -1; }
  if (containsC4Boundary(rightRect, leftRect)) { return 1; }
  return candidates.indexOf(left as RenderedDiagramElement) - candidates.indexOf(right as RenderedDiagramElement);
}

function containsC4Boundary(outer: DOMRect, inner: DOMRect): boolean {
  return hasC4BoundaryGeometry(outer, inner) && containsC4HorizontalBoundary(outer, inner) && containsC4VerticalBoundary(outer, inner);
}

function hasC4BoundaryGeometry(outer: DOMRect, inner: DOMRect): boolean {
  return outer.width > 0 && outer.height > 0 && Math.abs(outer.width - inner.width) + Math.abs(outer.height - inner.height) > 0;
}

function containsC4HorizontalBoundary(outer: DOMRect, inner: DOMRect): boolean {
  return outer.left <= inner.left && outer.right >= inner.right;
}

function containsC4VerticalBoundary(outer: DOMRect, inner: DOMRect): boolean {
  return outer.top <= inner.top && outer.bottom >= inner.bottom;
}

function matchesC4FullIdentity(candidate: Element, element: DiagramElement): boolean {
  const identity = element.renderIdentity;
  return identity !== undefined && readC4RenderedIdentity(candidate) === normalizeC4IdentityText(identity);
}

function matchesC4SourceIdentity(candidate: Element, element: DiagramElement): boolean {
  const sourceId = element.renderId;
  return sourceId !== undefined && (candidate.getAttribute("id") === sourceId ||
    hasExactC4Text(candidate, sourceId, readC4SourceLabel(element, sourceId)));
}

function readC4SourceLabel(element: DiagramElement, sourceId: string): string {
  return element.renderIdentity === undefined ? element.label : sourceId;
}

function readC4RenderedIdentity(candidate: Element): string {
  return Array.from(candidate.querySelectorAll("text"), (item) => normalizeC4IdentityText(normalizeTextContent(item)))
    .filter((text) => !/^<<[^<>]+>>$/u.test(text)).join("");
}

function hasExactC4Text(candidate: Element, sourceId: string, label: string): boolean {
  const labels = [candidate, ...Array.from(candidate.querySelectorAll("title, text"))];
  return labels.some((item) => matchesC4Label(item, sourceId, label)) ||
    normalizeC4IdentityText(matchesC4IdentityText(candidate)) === normalizeC4IdentityText(label) || matchesC4LabelFragments(candidate, label);
}

function matchesC4LabelFragments(candidate: Element, label: string): boolean {
  const expected = label.split(/<br\s*\/?>/iu).map(normalizeC4IdentityText);
  const rendered = Array.from(candidate.querySelectorAll("title, text"), (item) => normalizeC4IdentityText(normalizeTextContent(item)));
  return rendered.some((_item, index) => expected.every((fragment, offset) => rendered[index + offset] === fragment));
}

function matchesC4Label(label: Element, sourceId: string, expectedLabel: string): boolean {
  const text = normalizeC4IdentityText(normalizeTextContent(label));
  return text === normalizeC4IdentityText(sourceId) || text === normalizeC4IdentityText(expectedLabel);
}

function matchesC4IdentityText(candidate: Element): string {
  return normalizeTextContent(candidate);
}

function normalizeC4IdentityText(value: string): string {
  return value.replace(/<br\s*\/?>/giu, " ").replaceAll("[", "").replaceAll("]", "").replace(/\s+/gu, "").toLowerCase();
}

function annotateC4Relationship(element: DiagramElement, context: {
  relations: RenderedDiagramElement[];
}): void {
  const index = (element.renderOrder ?? 1) - 1;
  const connector = context.relations.at(index);
  setC4RelationshipTarget(connector, element);
  readC4RelationshipLabels(element.label, element.renderTechnology).forEach((label) => annotateC4RelationshipLabel(connector, element, label));
}

function annotateC4RelationshipLabel(connector: RenderedDiagramElement | undefined, element: DiagramElement, label: string): void {
  const target = readC4RelationshipLabelTarget(connector, label);
  if (target !== null) { setDiagramElementDataset(target, element); }
}

function readC4RelationshipLabelTarget(connector: RenderedDiagramElement | undefined, label: string): RenderedDiagramElement | null {
  return readC4RelationshipFollowingSiblings(connector)
    .find((candidate) => candidate.matches("text") && matchesC4RelationshipLabel(candidate, label)) as RenderedDiagramElement | undefined ?? null;
}

function matchesC4RelationshipLabel(candidate: Element, label: string): boolean {
  const renderedLabel = normalizeTextContent(candidate);
  return renderedLabel === label || renderedLabel.replace(/^\d+:\s*/u, "") === label;
}

function readC4RelationshipFollowingSiblings(connector: RenderedDiagramElement | undefined): Element[] {
  const parent = readC4ConnectorParent(connector);
  if (parent === null) { return []; }
  const siblings = Array.from(parent.children);
  const following = siblings.slice(siblings.indexOf(connector!) + 1);
  const nextConnector = following.findIndex(isC4RelationshipConnector);
  return nextConnector < 0 ? following : following.slice(0, nextConnector);
}

function readC4ConnectorParent(connector: RenderedDiagramElement | undefined): Element | null {
  return connector === undefined ? null : connector.parentElement;
}

function isC4RelationshipConnector(element: Element): boolean {
  return element.hasAttribute("marker-end") || element.hasAttribute("marker-start");
}

function readC4RelationshipLabels(label: string, technology = ""): string[] {
  return [...readC4RelationText(label, technology).split(/<br\s*\/?>/iu), technology && `[${technology}]`].filter(Boolean);
}

function readC4RelationText(label: string, technology: string): string {
  const separator = label.indexOf(": ");
  if (separator < 0) { return ""; }
  return stripC4Technology(label.slice(separator + 2), technology);
}

function stripC4Technology(relation: string, technology: string): string {
  const suffix = ` [${technology}]`;
  return technology && relation.endsWith(suffix) ? relation.slice(0, -suffix.length) : relation;
}

function setC4RelationshipTarget(target: RenderedDiagramElement | undefined, element: DiagramElement): void {
  if (target !== undefined) {
    setDiagramElementDataset(target, element);
  }
}
