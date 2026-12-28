import type { DiagramZoomContentBounds } from "$lib/diagram-zoom";

export function readRenderedDiagramBounds(
  content: HTMLElement,
  elementSelector: string
): DiagramZoomContentBounds | null {
  return mergeDiagramBounds(
    Array.from(content.querySelectorAll<Element>(elementSelector))
      .map((element) => toRenderedDiagramBounds(content, element))
      .filter((bounds): bounds is DiagramZoomContentBounds => bounds !== null)
  );
}

function toRenderedDiagramBounds(
  content: HTMLElement,
  element: Element
): DiagramZoomContentBounds | null {
  const contentRect = content.getBoundingClientRect();
  const elementRect = element.getBoundingClientRect();

  return hasUsableDiagramRect(elementRect)
    ? {
        left: elementRect.left - contentRect.left,
        top: elementRect.top - contentRect.top,
        width: elementRect.width,
        height: elementRect.height
      }
    : null;
}

function mergeDiagramBounds(boundsList: DiagramZoomContentBounds[]): DiagramZoomContentBounds | null {
  if (boundsList.length === 0) {
    return null;
  }

  return boundsList.reduce((currentBounds, bounds) => {
    const right = Math.max(currentBounds.left + currentBounds.width, bounds.left + bounds.width);
    const bottom = Math.max(currentBounds.top + currentBounds.height, bounds.top + bounds.height);
    const left = Math.min(currentBounds.left, bounds.left);
    const top = Math.min(currentBounds.top, bounds.top);

    return {
      left,
      top,
      width: right - left,
      height: bottom - top
    };
  });
}

export function readRenderedSvgOrigin(
  content: HTMLElement,
  svg: SVGSVGElement
): { left: number; top: number } | null {
  const contentRect = content.getBoundingClientRect();
  const svgRect = svg.getBoundingClientRect();

  return hasUsableDiagramRect(svgRect)
    ? {
        left: svgRect.left - contentRect.left,
        top: svgRect.top - contentRect.top
      }
    : null;
}

function hasUsableDiagramRect(rect: DOMRect): boolean {
  return rect.width + rect.height > 0;
}
