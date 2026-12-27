
export const MESSAGE_MARKER_ATTRIBUTES = ["marker-start", "marker-mid", "marker-end"] as const;

export function readLineMarkerElement(
  lineElement: SVGElement,
  attributeName: (typeof MESSAGE_MARKER_ATTRIBUTES)[number]
): SVGMarkerElement | null {
  const markerReference = readMarkerReference(lineElement, attributeName);

  return markerReference === null ? null : readOwnedMarkerElement(lineElement, markerReference);
}

function readOwnedMarkerElement(lineElement: SVGElement, markerId: string): SVGMarkerElement | null {
  const markerElement = readSvgScopedMarkerElement(lineElement, markerId) ?? readDocumentMarkerElement(lineElement, markerId);

  return isSvgMarkerElement(markerElement) ? markerElement : null;
}

function readSvgScopedMarkerElement(lineElement: SVGElement, markerId: string): Element | null {
  return lineElement.ownerSVGElement?.querySelector(`#${markerId}`) ?? null;
}

function readDocumentMarkerElement(lineElement: SVGElement, markerId: string): Element | null {
  return lineElement.ownerDocument.getElementById(markerId);
}

function readMarkerReference(
  lineElement: SVGElement,
  attributeName: (typeof MESSAGE_MARKER_ATTRIBUTES)[number]
): string | null {
  return extractMarkerId(lineElement.getAttribute(attributeName));
}

function extractMarkerId(markerReference: string | null): string | null {
  const trimmedMarkerReference = markerReference?.trim();

  if (trimmedMarkerReference === undefined) {
    return null;
  }

  return readMarkerIdFromUrl(trimmedMarkerReference);
}

function readMarkerIdFromUrl(markerReference: string): string | null {
  const bounds = readMarkerUrlBounds(markerReference);

  if (bounds === null) {
    return null;
  }

  return sanitizeMarkerReference(markerReference.slice(bounds.hashIndex + 1, bounds.closeIndex));
}

function readMarkerUrlBounds(
  markerReference: string
): { closeIndex: number; hashIndex: number } | null {
  const hashIndex = markerReference.indexOf("#");
  const closeIndex = markerReference.lastIndexOf(")");

  return hasInvalidMarkerUrlBounds(hashIndex, closeIndex) ? null : { closeIndex, hashIndex };
}

function hasInvalidMarkerUrlBounds(hashIndex: number, closeIndex: number): boolean {
  return hashIndex === -1 || closeIndex === -1 || hashIndex >= closeIndex;
}

function sanitizeMarkerReference(markerReference: string): string | null {
  const normalizedReference = markerReference.replace(/['"]/gu, "").trim();

  return normalizedReference.length > 0 ? normalizedReference : null;
}

function isSvgMarkerElement(element: Element | null): element is SVGMarkerElement {
  return element?.tagName.toLowerCase() === "marker";
}

export function readExistingClonedMarker(
  markerElement: SVGMarkerElement,
  clonedMarkerId: string
): SVGMarkerElement | null {
  return markerElement.ownerSVGElement?.querySelector<SVGMarkerElement>(`#${clonedMarkerId}`) ?? null;
}

export function cloneMessageMarker(markerElement: SVGMarkerElement, clonedMarkerId: string): SVGMarkerElement {
  const clonedMarker = markerElement.cloneNode(true) as SVGMarkerElement;

  clonedMarker.id = clonedMarkerId;
  markerElement.parentElement?.append(clonedMarker);

  return clonedMarker;
}
