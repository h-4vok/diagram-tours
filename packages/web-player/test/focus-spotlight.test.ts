import { describe, expect, it } from "vitest";

import { createFocusSpotlight, moveFocusSpotlight, readSpotlightLabel } from "../src/lib/focus-spotlight";

const ELEMENTS = ["a", "b", "a", "ghost"].map((id) => ({ id, kind: "node" as const, label: `Node<br/>${id}` }));

describe("focus spotlight", () => {
  it("shows the elements together while they are readable, or when nothing was drawn", () => {
    expect(create(0.6, { a: 1, b: 1 })).toBeNull();
    expect(create(null, {})).toBeNull();
  });

  it("splits a group that would be too small, without repeated or missing elements", () => {
    expect(create(0.3, { a: 1, b: 0.4 })?.items.map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("does not split when no element is readable alone, or when there is only one", () => {
    expect(create(0.3, { a: 0.35, b: 0.4 })).toBeNull();
    expect(create(0.3, { a: 1 })).toBeNull();
  });

  it("moves in both directions and wraps around", () => {
    const first = { index: 0, items: ELEMENTS.slice(0, 2) };

    expect(moveFocusSpotlight(first, 1).index).toBe(1);
    expect(moveFocusSpotlight(first, -1).index).toBe(1);
    expect(moveFocusSpotlight(moveFocusSpotlight(first, 1), 1).index).toBe(0);
    expect(readSpotlightLabel(first)).toBe("Node a");
  });
});

function create(groupScale: number | null, scales: Record<string, number>) {
  return createFocusSpotlight({
    elements: ELEMENTS,
    groupScale,
    readElementScale: (id) => scales[id] ?? null
  });
}
