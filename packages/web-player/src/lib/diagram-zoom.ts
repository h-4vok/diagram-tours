import type { DiagramMinimapMetrics } from "$lib/diagram-minimap";

export const DEFAULT_ZOOM_SCALE = 1;
export const MIN_ZOOM_SCALE = 0.5;
export const MAX_ZOOM_SCALE = 2;
export const ZOOM_SCALE_STEP = 0.25;
/* Fitting may go below the smallest manual step, so a whole large diagram is visible at once. */
const MIN_FIT_SCALE = 0.1;
const FIT_VIEW_PADDING = 32;
const MIN_READABLE_SCALE = 0.75;

export interface DiagramZoomContentBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function canZoomIn(scale: number): boolean {
  return scale < MAX_ZOOM_SCALE;
}

export function canZoomOut(scale: number): boolean {
  return scale > MIN_ZOOM_SCALE;
}

export function createNextZoomScale(
  scale: number,
  direction: "in" | "out" | "reset",
): number {
  if (direction === "reset") {
    return DEFAULT_ZOOM_SCALE;
  }

  // A fitted 74.5% counts as 75%, so the next click always makes a visible change.
  const steps = Math.round((scale / ZOOM_SCALE_STEP) * 10) / 10;
  const nextSteps = direction === "in" ? Math.floor(steps) + 1 : Math.ceil(steps) - 1;

  return clampScale(nextSteps * ZOOM_SCALE_STEP, MIN_ZOOM_SCALE);
}

/* A gesture zooms freely between twice the size and the whole diagram in view. */
export function createGestureZoomScale(input: {
  factor: number;
  scale: number;
  svgHeight: number;
  svgWidth: number;
  viewportHeight: number;
  viewportWidth: number;
}): number {
  const fitScale = Math.min(
    readAvailableViewport(input.viewportWidth) / input.svgWidth,
    readAvailableViewport(input.viewportHeight) / input.svgHeight,
  );
  const minScale = Math.min(input.scale, MIN_ZOOM_SCALE, Math.max(MIN_FIT_SCALE, fitScale));

  return clampScale(input.scale * input.factor, minScale);
}

export function formatZoomPercentage(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}

export function createContentZoomToFitScale(input: {
  bounds: DiagramZoomContentBounds;
  svgHeight: number;
  svgWidth: number;
  viewportHeight: number;
  viewportWidth: number;
}): number | null {
  const normalizedBounds = readNormalizedFitBounds(input);

  if (normalizedBounds === null) {
    return null;
  }

  return clampScale(
    Math.min(
      readAvailableViewport(input.viewportWidth) / normalizedBounds.width,
      readAvailableViewport(input.viewportHeight) / normalizedBounds.height,
    ),
    MIN_FIT_SCALE,
  );
}

export function createCenteredContentScrollPosition(input: {
  bounds: DiagramZoomContentBounds;
  metrics: DiagramMinimapMetrics;
}): {
  scrollLeft: number;
  scrollTop: number;
} | null {
  if (!hasStableMetrics(input.metrics) || !hasStableZoomBounds(input.bounds)) {
    return null;
  }

  return {
    scrollLeft: clampScrollTarget(
      input.bounds.left + input.bounds.width / 2 - input.metrics.viewportWidth / 2,
      input.metrics.contentWidth - input.metrics.viewportWidth,
    ),
    scrollTop: clampScrollTarget(
      input.bounds.top + input.bounds.height / 2 - input.metrics.viewportHeight / 2,
      input.metrics.contentHeight - input.metrics.viewportHeight,
    ),
  };
}

export function createPreservedZoomScrollPosition(input: {
  nextMetrics: DiagramMinimapMetrics;
  previousMetrics: DiagramMinimapMetrics;
}): {
  scrollLeft: number;
  scrollTop: number;
} | null {
  if (
    !hasStableMetrics(input.previousMetrics) ||
    !hasStableMetrics(input.nextMetrics)
  ) {
    return null;
  }

  const centerRatios = readViewportCenterRatios(input.previousMetrics);

  return {
    scrollLeft: clampScrollTarget(
      centerRatios.x * input.nextMetrics.contentWidth -
        input.nextMetrics.viewportWidth / 2,
      input.nextMetrics.contentWidth - input.nextMetrics.viewportWidth,
    ),
    scrollTop: clampScrollTarget(
      centerRatios.y * input.nextMetrics.contentHeight -
        input.nextMetrics.viewportHeight / 2,
      input.nextMetrics.contentHeight - input.nextMetrics.viewportHeight,
    ),
  };
}

/* A diagram that is only a little too large opens fitted, so its steps need no panning. */
export function createInitialZoomScale(fitScale: number | null): number {
  return fitScale !== null && fitScale >= MIN_READABLE_SCALE
    ? Math.min(DEFAULT_ZOOM_SCALE, fitScale)
    : DEFAULT_ZOOM_SCALE;
}

/* A step may shrink the diagram so its focus fits, but never enlarges it past the reader's own zoom. */
export function createStepZoomScale(input: {
  fitScale: number | null;
  isOverview: boolean;
  preferredScale: number;
}): number {
  const fitScale = input.fitScale ?? input.preferredScale;
  const readableScale = input.isOverview ? fitScale : Math.max(MIN_ZOOM_SCALE, fitScale);

  return Math.min(input.preferredScale, readableScale);
}

export function applySvgZoom(svg: SVGSVGElement, scale: number): boolean {
  const intrinsicSize = readIntrinsicSvgSize(svg);

  if (intrinsicSize === null) {
    return false;
  }

  const normalizedScale = clampScale(scale, MIN_FIT_SCALE);

  svg.setAttribute(
    "width",
    String(roundToPixel(intrinsicSize.width * normalizedScale)),
  );
  svg.setAttribute(
    "height",
    String(roundToPixel(intrinsicSize.height * normalizedScale)),
  );
  svg.dataset.zoomScale = String(normalizedScale);

  return true;
}

function clampScale(scale: number, minScale: number): number {
  return Math.max(minScale, Math.min(scale, MAX_ZOOM_SCALE));
}

function normalizeBoundsToSvg(
  bounds: DiagramZoomContentBounds,
  svgSize: { height: number; width: number },
): DiagramZoomContentBounds | null {
  const left = clampBoundsOrigin(bounds.left, svgSize.width);
  const top = clampBoundsOrigin(bounds.top, svgSize.height);
  const right = clampBoundsOrigin(bounds.left + bounds.width, svgSize.width);
  const bottom = clampBoundsOrigin(bounds.top + bounds.height, svgSize.height);
  const width = right - left;
  const height = bottom - top;

  return width > 0 && height > 0 ? { left, top, width, height } : null;
}

function readNormalizedFitBounds(input: {
  bounds: DiagramZoomContentBounds;
  svgHeight: number;
  svgWidth: number;
  viewportHeight: number;
  viewportWidth: number;
}): DiagramZoomContentBounds | null {
  return hasStableZoomBounds(input.bounds) && hasStableViewportSize(input)
    ? normalizeBoundsToSvg(input.bounds, {
        height: input.svgHeight,
        width: input.svgWidth,
      })
    : null;
}

function readIntrinsicSvgSize(
  svg: SVGSVGElement,
): { height: number; width: number } | null {
  const width = readIntrinsicSvgDimension(svg, "width");

  if (width === null) {
    return null;
  }

  const height = readIntrinsicSvgDimension(svg, "height");

  return height === null ? null : { height, width };
}

function readViewportCenterRatios(metrics: DiagramMinimapMetrics): {
  x: number;
  y: number;
} {
  return {
    x: readViewportCenterRatio(
      metrics.scrollLeft,
      metrics.viewportWidth,
      metrics.contentWidth,
    ),
    y: readViewportCenterRatio(
      metrics.scrollTop,
      metrics.viewportHeight,
      metrics.contentHeight,
    ),
  };
}

function readIntrinsicSvgDimension(
  svg: SVGSVGElement,
  axis: "height" | "width",
): number | null {
  return readPositiveFiniteNumber(readSvgDimensionValue(svg, axis));
}

function readSvgDimensionValue(
  svg: SVGSVGElement,
  axis: "height" | "width",
): string | null {
  return (
    readSvgDatasetDimension(svg, axis) ?? readSvgAttributeDimension(svg, axis)
  );
}

function readSvgDatasetDimension(
  svg: SVGSVGElement,
  axis: "height" | "width",
): string | undefined {
  return axis === "height"
    ? svg.dataset.intrinsicHeight
    : svg.dataset.intrinsicWidth;
}

function readSvgAttributeDimension(
  svg: SVGSVGElement,
  axis: "height" | "width",
): string | null {
  return axis === "height"
    ? svg.getAttribute("height")
    : svg.getAttribute("width");
}

function readPositiveFiniteNumber(value: string | null): number | null {
  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function hasStableZoomBounds(bounds: DiagramZoomContentBounds): boolean {
  return hasFiniteBoundsOrigin(bounds) && hasFiniteBoundsSize(bounds);
}

function hasStableMetrics(metrics: DiagramMinimapMetrics): boolean {
  return hasStableContent(metrics) && hasStableViewport(metrics);
}

function hasStableViewportSize(input: {
  svgHeight: number;
  svgWidth: number;
  viewportHeight: number;
  viewportWidth: number;
}): boolean {
  return (
    hasStableSvgSize({ height: input.svgHeight, width: input.svgWidth }) &&
    isFinitePositive(input.viewportWidth) &&
    isFinitePositive(input.viewportHeight)
  );
}

function hasStableSvgSize(size: { height: number; width: number }): boolean {
  return isFinitePositive(size.width) && isFinitePositive(size.height);
}

function hasFiniteBoundsOrigin(bounds: DiagramZoomContentBounds): boolean {
  return Number.isFinite(bounds.left) && Number.isFinite(bounds.top);
}

function hasFiniteBoundsSize(bounds: DiagramZoomContentBounds): boolean {
  return isFinitePositive(bounds.width) && isFinitePositive(bounds.height);
}

function hasStableContent(metrics: DiagramMinimapMetrics): boolean {
  return (
    isFinitePositive(metrics.contentWidth) &&
    isFinitePositive(metrics.contentHeight)
  );
}

function hasStableViewport(metrics: DiagramMinimapMetrics): boolean {
  return (
    isFinitePositive(metrics.viewportWidth) &&
    isFinitePositive(metrics.viewportHeight)
  );
}

function readViewportCenterRatio(
  scroll: number,
  viewport: number,
  content: number,
): number {
  return (sanitizeFiniteValue(scroll) + viewport / 2) / content;
}

function clampScrollTarget(target: number, maxScroll: number): number {
  const sanitizedMaxScroll = Math.max(0, sanitizeFiniteValue(maxScroll));
  const sanitizedTarget = sanitizeFiniteValue(target);

  if (sanitizedTarget < 0) {
    return 0;
  }

  if (sanitizedTarget > sanitizedMaxScroll) {
    return sanitizedMaxScroll;
  }

  return Math.round(sanitizedTarget);
}

function clampBoundsOrigin(value: number, maxValue: number): number {
  const sanitizedValue = sanitizeFiniteValue(value);

  if (sanitizedValue < 0) {
    return 0;
  }

  if (sanitizedValue > maxValue) {
    return maxValue;
  }

  return sanitizedValue;
}

function readAvailableViewport(value: number): number {
  return Math.max(1, sanitizeFiniteValue(value) - FIT_VIEW_PADDING * 2);
}

function isFinitePositive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function sanitizeFiniteValue(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function roundToPixel(value: number): number {
  return Math.round(value * 100) / 100;
}
