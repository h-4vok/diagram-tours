import { describe, expect, it } from "vitest";

import { readRenderedDiagramBounds, readRenderedSvgOrigin } from "../src/lib/diagram-bounds";

describe("diagram bounds", () => {
  it("merges what is drawn, relative to the content, and ignores empty elements", () => {
    const content = place(document.createElement("div"), [10, 20, 500, 500]);
    content.append(
      place(document.createElement("i"), [30, 40, 10, 10]),
      place(document.createElement("i"), [20, 90, 50, 0]),
      place(document.createElement("i"), [0, 0, 0, 0])
    );

    expect(readRenderedDiagramBounds(content, "i")).toEqual({ height: 70 - 20, left: 10, top: 20, width: 50 });
    expect(readRenderedDiagramBounds(content, "b")).toBeNull();
  });

  it("reads the origin of a drawn svg only", () => {
    const content = place(document.createElement("div"), [10, 20, 500, 500]);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

    expect(readRenderedSvgOrigin(content, place(svg, [15, 30, 100, 100]))).toEqual({ left: 5, top: 10 });
    expect(readRenderedSvgOrigin(content, place(svg, [0, 0, 0, 0]))).toBeNull();
  });
});

function place<T extends Element>(element: T, [x, y, width, height]: [number, number, number, number]): T {
  element.getBoundingClientRect = () => new DOMRect(x, y, width, height);

  return element;
}
