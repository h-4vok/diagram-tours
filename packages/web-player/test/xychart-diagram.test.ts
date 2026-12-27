import { resolve } from "node:path";
import type { DiagramElement } from "@diagram-tour/core";
import { loadResolvedTour } from "@diagram-tour/parser";
import { describe, expect, it } from "vitest";

import { createFocusGroup } from "../src/lib/focus-group";
import { applyFocusState } from "../src/lib/mermaid-diagram";
import { annotateXyChartElements } from "../src/lib/mermaid/xychart";

const FIXTURE = resolve(process.cwd(), "test/fixtures/xychart/server-load.tour.yaml");
const RECT = '<rect x="10" y="50" width="20" fill="blue"></rect>';

describe("XY chart diagram", () => {
  it("annotates bars and adds one marker per line value", async () => {
    const { container } = await renderFixture();

    expect(readIds(container, ".bar-plot-0 rect")).toEqual([
      "point-cpu-peak-mon", "point-cpu-peak-tue-late", "point-cpu-peak-q12025", "point-cpu-peak-mon-2"
    ]);
    expect(readIds(container, ".line-plot-1 circle")).toEqual([
      "point-line-2-mon", "point-line-2-tue-late", "point-line-2-q12025"
    ]);
    expect(container.querySelector<SVGElement>(".line-plot-1 path")?.style.stroke).toBe("red");
    expect(container.querySelector(".line-plot-1 circle:nth-of-type(2)")?.getAttribute("cy")).toBe("120.5");
  });

  it("adds a legend for named series and a value for each point", async () => {
    const { container } = await renderFixture();
    const legend = Array.from(container.querySelectorAll(".xychart-legend"));
    const svg = container.querySelector("svg")!;
    const value = container.querySelector('.xychart-values [data-node-id="point-cpu-peak-tue-late"]')!;

    expect(legend.map((entry) => entry.textContent)).toEqual(["CPU: peak", "Límite"]);
    expect(legend[1]!.querySelector("rect")!.style.fill).toBe("green");
    expect(svg.getAttribute("viewBox")).toBe("0 -28 960 468");
    expect(svg.getAttribute("height")).toBe("468");
    expect([value.textContent, value.getAttribute("x"), value.getAttribute("y")]).toEqual(["20.5", "20", "38"]);
  });

  it("makes room above the plot for the highest value", () => {
    const { svg, legendY } = renderHighBar("");

    expect(svg.getAttribute("viewBox")).toBe("0 -52 960 492");
    expect(legendY).toBe("translate(60, -52)");
  });

  it("moves the title above the highest value", () => {
    const { svg } = renderHighBar('<g class="chart-title"><text transform="translate(480, 20) rotate(0)" font-size="20"></text></g>');

    expect(svg.querySelector(".chart-title")?.getAttribute("transform")).toBe("translate(0, -54)");
    expect(svg.getAttribute("viewBox")).toBe("0 -82 960 522");
  });

  it("moves focus between one bar and a series with another point", async () => {
    const { container, tour } = await renderFixture();
    const focus = (step: number) => {
      applyFocusState({ container, focusGroup: createFocusGroup(tour.steps[step]!.focus.map(({ id }) => id)) });
      return Array.from(container.querySelectorAll('[data-focus-state="focused"]'), ({ tagName }) => tagName);
    };

    expect(focus(1)).toEqual(["rect", "text"]);
    expect(focus(2)).toEqual(["circle", "g", "text", "g"]);
    expect(focus(0)).toEqual([]);
  });

  it("skips series Mermaid did not draw and charts without an SVG", () => {
    const container = document.createElement("div");
    const series: DiagramElement[] = [
      { id: "series-a", kind: "group", label: "A", renderLabel: "A", renderOrder: 0 },
      { id: "series-b", kind: "group", label: "B", renderLabel: "B", renderOrder: 1 }
    ];

    annotateXyChartElements(container, series);
    expect(container.innerHTML).toBe("");

    container.innerHTML = '<svg viewBox="0 0 10 10"><g class="plot"><g class="bar-plot-1"></g></g></svg>';
    annotateXyChartElements(container, series);
    expect(readIds(container, "[data-node-id]")).toEqual(["series-b", "series-b"]);
    expect(container.querySelector<SVGElement>(".xychart-legend rect")?.style.fill).toBe("none");
  });
});

function renderHighBar(title: string) {
  const container = document.createElement("div");
  container.innerHTML = `<svg viewBox="0 0 960 440">${title}<g class="plot"><g class="bar-plot-0">
    <rect x="0" y="8" width="20" fill="blue"></rect></g></g></svg>`;
  annotateXyChartElements(container, [
    { id: "series-a", kind: "group", label: "A", renderLabel: "A", renderOrder: 0 },
    { id: "point-a-1", kind: "node", label: "A 1", renderOrder: 0, renderParentId: "series-a", data: { y: 9 } }
  ]);
  const legendY = container.querySelector(".xychart-legend")?.getAttribute("transform");
  return { legendY, svg: container.querySelector("svg")! };
}

async function renderFixture() {
  const container = document.createElement("div");
  const tour = await loadResolvedTour(FIXTURE);
  container.innerHTML = `<svg viewBox="0 0 960 440"><g class="plot">
    <g class="bar-plot-0">${RECT.repeat(4)}</g>
    <g class="line-plot-1"><path stroke="red" d="M1,102L3,120.5L5,106L7,NaN"></path></g>
    <g class="line-plot-2"><path stroke="green" d="M1,102L3,104L5,106L7,108"></path></g>
  </g></svg>`;
  annotateXyChartElements(container, tour.diagram.elements);
  return { container, tour };
}

function readIds(container: HTMLElement, selector: string): Array<string | undefined> {
  return Array.from(container.querySelectorAll<SVGElement>(selector), (element) => element.dataset.nodeId);
}
