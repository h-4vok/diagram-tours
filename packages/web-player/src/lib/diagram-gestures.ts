import { applySvgZoom, createGestureZoomScale } from "$lib/diagram-zoom";

/* A shorter move still counts as a click on the element under the pointer. */
const PAN_THRESHOLD = 4;
const WHEEL_LINE_HEIGHT = 33;
/* One notch of a wheel zooms by about 22%; a trackpad pinch sends many small deltas instead. */
const MAX_WHEEL_DELTA = 100;
const WHEEL_ZOOM_SPEED = 0.002;

export interface ZoomGesture {
  clientX: number;
  clientY: number;
  factor: number;
}

export function attachDiagramGestures(input: {
  container: HTMLElement;
  onZoom: (gesture: ZoomGesture) => void;
}): () => void {
  const detachWheelZoom = attachWheelZoom(input.container, input.onZoom);
  const detachDragPan = attachDragPan(input.container);

  return () => {
    detachWheelZoom();
    detachDragPan();
  };
}

/* Zooms the diagram and scrolls it so that the point under the pointer stays in place. */
export function zoomDiagramAtPoint(input: {
  container: HTMLElement;
  gesture: ZoomGesture;
  scale: number;
  svg: SVGSVGElement;
}): number {
  const { container, gesture, scale, svg } = input;
  const before = svg.getBoundingClientRect();
  const nextScale = createGestureZoomScale({
    factor: gesture.factor,
    scale,
    svgHeight: before.height / scale,
    svgWidth: before.width / scale,
    viewportHeight: container.clientHeight,
    viewportWidth: container.clientWidth
  });

  applySvgZoom(svg, nextScale);

  const after = svg.getBoundingClientRect();
  const ratio = nextScale / scale;

  container.scrollLeft += after.left + (gesture.clientX - before.left) * ratio - gesture.clientX;
  container.scrollTop += after.top + (gesture.clientY - before.top) * ratio - gesture.clientY;

  return nextScale;
}

/* Browsers report a trackpad pinch as a wheel event with the Ctrl key. */
function attachWheelZoom(container: HTMLElement, onZoom: (gesture: ZoomGesture) => void): () => void {
  let frame = 0;
  let pendingFactor = 1;

  const handleWheel = (event: WheelEvent): void => {
    if (!event.ctrlKey && !event.metaKey) {
      return;
    }

    event.preventDefault();
    pendingFactor *= readWheelZoomFactor(event);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const factor = pendingFactor;

      pendingFactor = 1;
      onZoom({ clientX: event.clientX, clientY: event.clientY, factor });
    });
  };

  container.addEventListener("wheel", handleWheel, { passive: false });

  return () => {
    cancelAnimationFrame(frame);
    container.removeEventListener("wheel", handleWheel);
  };
}

function readWheelZoomFactor(event: WheelEvent): number {
  const delta = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : event.deltaY * WHEEL_LINE_HEIGHT;

  return Math.exp(-Math.max(-MAX_WHEEL_DELTA, Math.min(delta, MAX_WHEEL_DELTA)) * WHEEL_ZOOM_SPEED);
}

function attachDragPan(container: HTMLElement): () => void {
  const attached = new AbortController();
  const { signal } = attached;
  let stopPan = (): void => undefined;

  const handlePointerDown = (event: PointerEvent): void => {
    stopPan();
    delete container.dataset.panned;

    if (canStartPan(container, event)) {
      stopPan = startPan(container, event);
    }
  };

  container.addEventListener("pointerdown", handlePointerDown, { signal });
  container.addEventListener("click", (event) => swallowPanClick(container, event), { capture: true, signal });
  container.addEventListener("dragstart", (event) => event.preventDefault(), { signal });

  return () => {
    stopPan();
    attached.abort();
  };
}

/* Touch already scrolls the diagram, and a press on a scrollbar lands outside the client area. */
function canStartPan(container: HTMLElement, event: PointerEvent): boolean {
  return event.button === 0 && event.pointerType !== "touch" && isInsideClientArea(container, event);
}

function isInsideClientArea(container: HTMLElement, event: PointerEvent): boolean {
  const rect = container.getBoundingClientRect();

  return event.clientX - rect.left < container.clientWidth && event.clientY - rect.top < container.clientHeight;
}

function startPan(container: HTMLElement, start: PointerEvent): () => void {
  const pan = new AbortController();
  const { signal } = pan;
  let last = { x: start.clientX, y: start.clientY };
  const stop = (): void => {
    pan.abort();
    delete container.dataset.panning;
  };
  const handleMove = (event: PointerEvent): void => {
    const deltaX = event.clientX - last.x;
    const deltaY = event.clientY - last.y;

    if (container.dataset.panning === undefined && Math.hypot(deltaX, deltaY) < PAN_THRESHOLD) {
      return;
    }

    container.dataset.panning = "true";
    container.dataset.panned = "true";
    /* Relative to the last move, so a zoom or a wheel turn during the drag is kept. */
    container.scrollLeft -= deltaX;
    container.scrollTop -= deltaY;
    last = { x: event.clientX, y: event.clientY };
  };

  window.addEventListener("pointermove", handleMove, { signal });
  window.addEventListener("pointerup", stop, { signal });
  window.addEventListener("pointercancel", stop, { signal });

  return stop;
}

/* The click that ends a drag must not open a step. */
function swallowPanClick(container: HTMLElement, event: MouseEvent): void {
  if (container.dataset.panned === "true") {
    delete container.dataset.panned;
    event.stopPropagation();
    event.preventDefault();
  }
}
