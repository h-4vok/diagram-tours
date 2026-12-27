import { type RenderedDiagramElement, readDiagramElementId } from "./rendered-element";

export type FlowchartConnectorEndpoint = {
  sourceId: string;
  targetId: string;
};

export type SvgNodeBounds = {
  elementId: string;
  height: number;
  left: number;
  top: number;
  width: number;
};

type SvgPointLike = { x: number; y: number };
export const FLOWCHART_CONNECTOR_SELECTOR = ".edgePath path, .flowchart-link";

export function readFlowchartNodeBounds(container: HTMLElement): SvgNodeBounds[] {
  return Array.from(container.querySelectorAll<RenderedDiagramElement>('[data-diagram-element-kind="node"]'))
    .flatMap((element) => {
      const elementId = readDiagramElementId(element);
      const bounds = readSvgNodeBounds(element);

      return bounds === null ? [] : [{ elementId, ...bounds }];
    });
}

function readSvgNodeBounds(
  element: RenderedDiagramElement
): Omit<SvgNodeBounds, "elementId"> | null {
  if (!isSvgGraphicsElement(element)) {
    return null;
  }

  const box = element.getBBox();

  return hasFiniteSvgBounds(box)
    ? {
        height: box.height,
        left: box.x,
        top: box.y,
        width: box.width
      }
    : null;
}

function hasFiniteSvgBounds(box: DOMRect | SVGRect): boolean {
  return [box.x, box.y, box.width, box.height].every(Number.isFinite) && box.width > 0 && box.height > 0;
}

function isSvgGraphicsElement(element: RenderedDiagramElement): element is SVGGraphicsElement {
  return typeof (element as SVGGraphicsElement).getBBox === "function";
}

export function readFlowchartConnectorEndpointFromGeometry(
  element: SVGElement,
  nodeBounds: SvgNodeBounds[]
): FlowchartConnectorEndpoint | null {
  const points = readFlowchartConnectorPoints(element);

  if (points === null) {
    return null;
  }

  const sourceId = readNearestNodeId(nodeBounds, points.start);
  const targetId = readNearestNodeId(nodeBounds, points.end);

  return hasUsableConnectorEndpoint(sourceId, targetId)
    ? {
        sourceId: sourceId as string,
        targetId: targetId as string
      }
    : null;
}

function readFlowchartConnectorPoints(
  element: SVGElement
): { end: SvgPointLike; start: SvgPointLike } | null {
  return (
    readSampledConnectorPointsIfPresent(element) ??
    readLineConnectorPoints(element) ??
    readPolylineConnectorPoints(element)
  );
}

function readSampledConnectorPointsIfPresent(element: SVGElement): { end: SvgPointLike; start: SvgPointLike } | null {
  return hasSampledGeometryApi(element) ? readSampledConnectorPoints(element) : null;
}

function readLineConnectorPoints(element: SVGElement): { end: SvgPointLike; start: SvgPointLike } | null {
  return isSvgLineElement(element)
    ? {
        end: readLinePoint(element, "x2", "y2"),
        start: readLinePoint(element, "x1", "y1")
      }
    : null;
}

function readPolylineConnectorPoints(
  element: SVGElement
): { end: SvgPointLike; start: SvgPointLike } | null {
  if (!isSvgPolylineElement(element)) {
    return null;
  }

  const points = readPolylinePoints(element);

  if (points === null) {
    return null;
  }

  return {
    end: points.at(-1) as SvgPointLike,
    start: points[0] as SvgPointLike
  };
}

function hasSampledGeometryApi(
  element: SVGElement
): element is SVGElement & { getPointAtLength(distance: number): DOMPoint; getTotalLength(): number } {
  const shape = element as SVGElement & {
    getPointAtLength?: (distance: number) => DOMPoint;
    getTotalLength?: () => number;
  };

  return typeof shape.getPointAtLength === "function" && typeof shape.getTotalLength === "function";
}

function readSampledConnectorPoints(
  element: SVGElement & { getPointAtLength(distance: number): DOMPoint; getTotalLength(): number }
): { end: SvgPointLike; start: SvgPointLike } | null {
  const totalLength = element.getTotalLength();

  if (!Number.isFinite(totalLength) || totalLength <= 0) {
    return null;
  }

  return {
    end: readSvgPoint(element.getPointAtLength(totalLength)),
    start: readSvgPoint(element.getPointAtLength(0))
  };
}

function readLinePoint(
  element: SVGElement,
  xAttribute: "x1" | "x2",
  yAttribute: "y1" | "y2"
): SvgPointLike {
  return {
    x: Number(element.getAttribute(xAttribute) ?? 0),
    y: Number(element.getAttribute(yAttribute) ?? 0)
  };
}

function readSvgPoint(point: SvgPointLike | DOMPoint | SVGPoint): SvgPointLike {
  return {
    x: Number(point.x),
    y: Number(point.y)
  };
}

function isSvgLineElement(element: SVGElement): element is SVGLineElement {
  return element.tagName.toLowerCase() === "line";
}

function isSvgPolylineElement(element: SVGElement): element is SVGPolylineElement {
  return element.tagName.toLowerCase() === "polyline";
}

function readPolylinePoints(element: SVGPolylineElement): SvgPointLike[] | null {
  if (hasUsablePolylinePoints(element.points)) {
    return Array.from({ length: element.points.length }, (_, index) => readSvgPoint(element.points.getItem(index)));
  }

  return readPolylinePointsFromAttribute(element.getAttribute("points"));
}

function hasUsablePolylinePoints(points: SVGPointList | undefined): points is SVGPointList {
  return points !== undefined && points.length > 1;
}

function readPolylinePointsFromAttribute(pointsAttribute: string | null): SvgPointLike[] | null {
  if (pointsAttribute === null) {
    return null;
  }

  const points = pointsAttribute
    .trim()
    .split(/\s+/u)
    .map(readPolylineAttributePoint)
    .filter((point): point is SvgPointLike => point !== null);

  return points.length > 1 ? points : null;
}

function readPolylineAttributePoint(segment: string): SvgPointLike | null {
  const [xValue, yValue] = segment.split(",", 2);
  const x = Number(xValue);
  const y = Number(yValue);

  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function readNearestNodeId(nodeBounds: SvgNodeBounds[], point: SvgPointLike): string | null {
  const nearest = nodeBounds.reduce<{ distance: number; elementId: string } | null>((best, current) => {
    const distance = readDistanceToNodeBounds(current, point);

    if (best === null || distance < best.distance) {
      return {
        distance,
        elementId: current.elementId
      };
    }

    return best;
  }, null);

  return nearest === null ? null : nearest.elementId;
}

function readDistanceToNodeBounds(bounds: SvgNodeBounds, point: SvgPointLike): number {
  const horizontal = readAxisDistance(point.x, bounds.left, bounds.left + bounds.width);
  const vertical = readAxisDistance(point.y, bounds.top, bounds.top + bounds.height);

  return Math.hypot(horizontal, vertical);
}

function readAxisDistance(value: number, start: number, end: number): number {
  if (value < start) {
    return start - value;
  }

  if (value > end) {
    return value - end;
  }

  return 0;
}

function hasUsableConnectorEndpoint(sourceId: string | null, targetId: string | null): boolean {
  return sourceId !== null && targetId !== null && sourceId !== targetId;
}
