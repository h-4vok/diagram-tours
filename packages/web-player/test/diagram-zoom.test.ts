import { describe, expect, it } from "vitest";

import {
  applySvgZoom,
  canZoomIn,
  canZoomOut,
  createCenteredContentScrollPosition,
  createContentZoomToFitScale,
  createGestureZoomScale,
  createInitialZoomScale,
  createNextZoomScale,
  createPreservedZoomScrollPosition,
  createStepZoomScale,
  DEFAULT_ZOOM_SCALE,
  formatZoomPercentage,
} from "../src/lib/diagram-zoom";

describe("diagram zoom helpers", () => {
  it("zooms freely with a gesture, from the whole diagram in view up to 200 percent", () => {
    const size = { svgHeight: 4000, svgWidth: 2000, viewportHeight: 864, viewportWidth: 1064 };

    expect(createGestureZoomScale({ ...size, factor: 1.1, scale: 1 })).toBeCloseTo(1.1);
    expect(createGestureZoomScale({ ...size, factor: 9, scale: 1 })).toBe(2);
    expect(createGestureZoomScale({ ...size, factor: 0.01, scale: 1 })).toBe(0.2);
    expect(createGestureZoomScale({ ...size, factor: 0.01, scale: 1, svgHeight: 400, svgWidth: 400 })).toBe(0.5);
    expect(createGestureZoomScale({ ...size, factor: 0.01, scale: 1, svgHeight: 90000 })).toBe(0.1);
  });

  it("starts at a 100 percent zoom level", () => {
    expect(DEFAULT_ZOOM_SCALE).toBe(1);
    expect(formatZoomPercentage(DEFAULT_ZOOM_SCALE)).toBe("100%");
  });

  it("clamps zoom changes to the supported range", () => {
    expect(createNextZoomScale(1, "in")).toBe(1.25);
    expect(createNextZoomScale(1, "out")).toBe(0.75);
    expect(createNextZoomScale(2, "in")).toBe(2);
    expect(createNextZoomScale(0.5, "out")).toBe(0.5);
    expect(createNextZoomScale(1.25, "reset")).toBe(1);
  });

  it("reports whether zoom controls should stay enabled", () => {
    expect(canZoomIn(1)).toBe(true);
    expect(canZoomIn(2)).toBe(false);
    expect(canZoomOut(1)).toBe(true);
    expect(canZoomOut(0.5)).toBe(false);
  });

  it("preserves the current viewport center across zoom changes", () => {
    expect(
      createPreservedZoomScrollPosition({
        nextMetrics: createMetrics({
          contentHeight: 1280,
          contentWidth: 1600,
        }),
        previousMetrics: createMetrics({
          scrollLeft: 100,
          scrollTop: 50,
        }),
      }),
    ).toEqual({
      scrollLeft: 280,
      scrollTop: 170,
    });
  });

  it("clamps preserved scroll positions when the computed target falls outside the stage", () => {
    expect(
      createPreservedZoomScrollPosition({
        nextMetrics: createMetrics({
          contentHeight: 600,
          contentWidth: 800,
        }),
        previousMetrics: createMetrics({
          scrollLeft: Number.NaN,
          scrollTop: 9999,
        }),
      }),
    ).toEqual({
      scrollLeft: 0,
      scrollTop: 300,
    });
  });

  it("moves from a fitted scale to the nearest manual zoom step", () => {
    expect(createNextZoomScale(0.62, "in")).toBe(0.75);
    expect(createNextZoomScale(0.62, "out")).toBe(0.5);
    expect(createNextZoomScale(0.3, "in")).toBe(0.5);
    expect(createNextZoomScale(0.745, "in")).toBe(1);
  });

  it("opens a diagram fitted when it is almost readable at that size, and at 100 percent otherwise", () => {
    expect(createInitialZoomScale(0.82)).toBe(0.82);
    expect(createInitialZoomScale(1.6)).toBe(1);
    expect(createInitialZoomScale(0.4)).toBe(1);
    expect(createInitialZoomScale(null)).toBe(1);
  });

  it("shrinks a step so its focus fits, without enlarging past the preferred zoom", () => {
    expect(createStepZoomScale({ fitScale: 0.8, isOverview: false, preferredScale: 1 })).toBe(0.8);
    expect(createStepZoomScale({ fitScale: 0.2, isOverview: false, preferredScale: 1 })).toBe(0.5);
    expect(createStepZoomScale({ fitScale: 0.2, isOverview: true, preferredScale: 1 })).toBe(0.2);
    expect(createStepZoomScale({ fitScale: 1.8, isOverview: false, preferredScale: 1 })).toBe(1);
    expect(createStepZoomScale({ fitScale: null, isOverview: true, preferredScale: 1.25 })).toBe(1.25);
  });

  it("returns null when zoom preservation metrics are unstable", () => {
    expect(
      createPreservedZoomScrollPosition({
        nextMetrics: createMetrics(),
        previousMetrics: createMetrics({
          contentWidth: 0,
        }),
      }),
    ).toBeNull();
  });

  it("creates a fit scale from real content bounds instead of the stage size", () => {
    expect(
      createContentZoomToFitScale({
        bounds: {
          height: 120,
          left: 180,
          top: 140,
          width: 320,
        },
        svgHeight: 640,
        svgWidth: 960,
        viewportHeight: 480,
        viewportWidth: 720,
      }),
    ).toBe(2);
  });

  it("creates a fit scale that can zoom out for large diagrams", () => {
    expect(
      createContentZoomToFitScale({
        bounds: {
          height: 560,
          left: 0,
          top: 0,
          width: 1400,
        },
        svgHeight: 640,
        svgWidth: 1600,
        viewportHeight: 480,
        viewportWidth: 720,
      }),
    ).toBeCloseTo(0.469, 3);
  });

  it("returns null when real-content fit inputs are unstable", () => {
    expect(
      createContentZoomToFitScale({
        bounds: {
          height: 0,
          left: 0,
          top: 0,
          width: 400,
        },
        svgHeight: 640,
        svgWidth: 960,
        viewportHeight: 480,
        viewportWidth: 720,
      }),
    ).toBeNull();
  });

  it("returns null when clamped real-content bounds collapse outside the svg", () => {
    expect(
      createContentZoomToFitScale({
        bounds: {
          height: 80,
          left: 980,
          top: 120,
          width: 120,
        },
        svgHeight: 640,
        svgWidth: 960,
        viewportHeight: 480,
        viewportWidth: 720,
      }),
    ).toBeNull();
  });

  it("clamps negative real-content bounds back into the svg before fitting", () => {
    expect(
      createContentZoomToFitScale({
        bounds: {
          height: 100,
          left: -20,
          top: -10,
          width: 200,
        },
        svgHeight: 640,
        svgWidth: 960,
        viewportHeight: 480,
        viewportWidth: 720,
      }),
    ).toBe(2);
  });

  it("recenters the viewport on real content bounds", () => {
    expect(
      createCenteredContentScrollPosition({
        bounds: {
          height: 84,
          left: 150,
          top: 290,
          width: 1098,
        },
        metrics: createMetrics({
          contentHeight: 920,
          contentWidth: 1320,
          viewportHeight: 480,
          viewportWidth: 720,
        }),
      }),
    ).toEqual({
      scrollLeft: 339,
      scrollTop: 92,
    });
  });

  it("returns null when centered-content scroll inputs are unstable", () => {
    expect(
      createCenteredContentScrollPosition({
        bounds: {
          height: 84,
          left: 150,
          top: 290,
          width: 0,
        },
        metrics: createMetrics(),
      }),
    ).toBeNull();
  });

  it("applies zoom using intrinsic svg dimensions", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

    svg.dataset.intrinsicWidth = "960";
    svg.dataset.intrinsicHeight = "640";

    expect(applySvgZoom(svg, 1.25)).toBe(true);
    expect(svg.getAttribute("width")).toBe("1200");
    expect(svg.getAttribute("height")).toBe("800");
    expect(svg.dataset.zoomScale).toBe("1.25");
  });

  it("falls back to width and height attributes when intrinsic dataset values are missing", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

    svg.setAttribute("width", "960");
    svg.setAttribute("height", "640");

    expect(applySvgZoom(svg, 5)).toBe(true);
    expect(svg.getAttribute("width")).toBe("1920");
    expect(svg.getAttribute("height")).toBe("1280");
    expect(svg.dataset.zoomScale).toBe("2");
  });

  it("formats fitted scales that fall between the manual steps", () => {
    expect(formatZoomPercentage(0.336)).toBe("34%");
  });

  it("does not apply zoom when intrinsic svg dimensions are missing", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

    expect(applySvgZoom(svg, 1.25)).toBe(false);
    expect(svg.getAttribute("width")).toBeNull();
    expect(svg.getAttribute("height")).toBeNull();
  });

  it("does not apply zoom when only one intrinsic svg dimension is available", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

    svg.dataset.intrinsicWidth = "960";

    expect(applySvgZoom(svg, 1.25)).toBe(false);
    expect(svg.getAttribute("width")).toBeNull();
    expect(svg.getAttribute("height")).toBeNull();
  });
});

function createMetrics(
  input?: Partial<{
    contentHeight: number;
    contentWidth: number;
    scrollLeft: number;
    scrollTop: number;
    viewportHeight: number;
    viewportWidth: number;
  }>,
): {
  contentHeight: number;
  contentWidth: number;
  scrollLeft: number;
  scrollTop: number;
  viewportHeight: number;
  viewportWidth: number;
} {
  return {
    contentHeight: resolveMetric(input, "contentHeight", 800),
    contentWidth: resolveMetric(input, "contentWidth", 1000),
    scrollLeft: resolveMetric(input, "scrollLeft", 0),
    scrollTop: resolveMetric(input, "scrollTop", 0),
    viewportHeight: resolveMetric(input, "viewportHeight", 300),
    viewportWidth: resolveMetric(input, "viewportWidth", 400),
  };
}

function resolveMetric(
  input:
    | Partial<{
        contentHeight: number;
        contentWidth: number;
        scrollLeft: number;
        scrollTop: number;
        viewportHeight: number;
        viewportWidth: number;
      }>
    | undefined,
  key:
    | "contentHeight"
    | "contentWidth"
    | "scrollLeft"
    | "scrollTop"
    | "viewportHeight"
    | "viewportWidth",
  fallback: number,
): number {
  return input?.[key] ?? fallback;
}
