
const NODE_FOCUS_GRADIENT_ID = "diagram-tour-node-focus-gradient";
const NODE_HOVER_GRADIENT_ID = "diagram-tour-node-hover-gradient";

export function normalizeRenderedSvg(container: HTMLElement): void {
  const svg = container.querySelector<SVGSVGElement>("svg");

  if (svg === null) {
    return;
  }

  const viewBoxSize = readViewBoxSize(svg);

  if (viewBoxSize === null) {
    return;
  }

  svg.setAttribute("width", String(viewBoxSize.width));
  svg.setAttribute("height", String(viewBoxSize.height));
  svg.dataset.intrinsicWidth = String(viewBoxSize.width);
  svg.dataset.intrinsicHeight = String(viewBoxSize.height);
  svg.style.removeProperty("max-width");
}

export function injectNodeGradients(container: HTMLElement): void {
  const svg = container.querySelector<SVGSVGElement>("svg");

  if (svg === null) {
    return;
  }

  const defs = readOrCreateDefs(svg);

  ensureGradient(defs, {
    endColor: "var(--color-node-focus-fill-strong)",
    id: NODE_FOCUS_GRADIENT_ID,
    startColor: "var(--color-node-focus-fill)"
  });
  ensureGradient(defs, {
    endColor: "var(--color-node-hover-fill-strong)",
    id: NODE_HOVER_GRADIENT_ID,
    startColor: "var(--color-node-hover-fill)"
  });
}

function readOrCreateDefs(svg: SVGSVGElement): SVGDefsElement {
  const existingDefs = svg.querySelector("defs");

  if (isDefsElement(existingDefs)) {
    return existingDefs;
  }

  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");

  svg.insertBefore(defs, svg.firstChild);

  return defs;
}

function ensureGradient(
  defs: SVGDefsElement,
  input: { endColor: string; id: string; startColor: string }
): void {
  const existingGradient = defs.querySelector(`#${input.id}`);

  if (isLinearGradient(existingGradient)) {
    return;
  }

  defs.appendChild(createGradient(input));
}

function createGradient(input: {
  endColor: string;
  id: string;
  startColor: string;
}): SVGLinearGradientElement {
  const gradient = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");

  gradient.id = input.id;
  gradient.setAttribute("x1", "0%");
  gradient.setAttribute("y1", "0%");
  gradient.setAttribute("x2", "100%");
  gradient.setAttribute("y2", "100%");
  gradient.appendChild(createGradientStop("0%", input.startColor));
  gradient.appendChild(createGradientStop("100%", input.endColor));

  return gradient;
}

function createGradientStop(offset: string, color: string): SVGStopElement {
  const stop = document.createElementNS("http://www.w3.org/2000/svg", "stop");

  stop.setAttribute("offset", offset);
  stop.style.stopColor = color;

  return stop;
}

function isLinearGradient(element: Element | null): element is SVGLinearGradientElement {
  return element?.tagName.toLowerCase() === "lineargradient";
}

function isDefsElement(element: Element | null): element is SVGDefsElement {
  return element?.tagName.toLowerCase() === "defs";
}

function readViewBoxSize(svg: SVGSVGElement): { width: number; height: number } | null {
  const values = readViewBoxValues(svg);

  return values === null ? null : readNormalizedViewBoxSize(values);
}

function readViewBoxValues(svg: SVGSVGElement): number[] | null {
  const viewBox = svg.getAttribute("viewBox");

  if (viewBox === null) {
    return null;
  }

  const values = viewBox
    .trim()
    .split(/\s+/)
    .map((value) => Number(value));

  return values.length === 4 ? values : null;
}

function readPositiveFiniteValue(value: number): number | null {
  return Number.isFinite(value) && value > 0 ? value : null;
}

function readNormalizedViewBoxSize(values: number[]): { width: number; height: number } | null {
  const width = readPositiveFiniteValue(values[2]);

  if (width === null) {
    return null;
  }

  const height = readPositiveFiniteValue(values[3]);

  if (height === null) {
    return null;
  }

  return { width, height };
}
