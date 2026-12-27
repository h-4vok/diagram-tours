import { resolve } from "node:path";
import { loadResolvedTour } from "@diagram-tour/parser";
import { expect, it } from "vitest";

import { annotatePacketElements } from "../../src/lib/mermaid/packet";

const BLOCK = '<rect class="packetBlock"></rect><text class="packetLabel"></text><text class="packetByte"></text>';

it("maps fixture fields onto every row segment and groups the packet with its title", async () => {
  const tour = await loadResolvedTour(resolve(process.cwd(), "test/fixtures/packet/bit-ranges.tour.yaml"));
  const container = document.createElement("div");
  container.innerHTML = `<svg><g></g><g>${BLOCK.repeat(4)}</g><g>${BLOCK.repeat(2)}</g><text class="packetTitle"></text></svg>`;

  annotatePacketElements(container, tour.diagram.elements);

  const frame = container.querySelector<SVGElement>(".packet-frame")!;
  expect(frame.dataset.nodeId).toBe("packet");
  expect(frame.querySelectorAll(":scope > g")).toHaveLength(2);
  expect(frame.lastElementChild?.matches(".packetTitle")).toBe(true);
  for (const selector of [".packetBlock", ".packetLabel"]) {
    expect(Array.from(frame.querySelectorAll<SVGElement>(selector), (element) => element.dataset.nodeId)).toEqual([
      "field-type",
      "field-flag",
      "field-flag-2",
      "field-payload",
      "field-payload",
      "field-bits-26-31"
    ]);
  }
  expect(frame.querySelector(".packetByte[data-node-id]")).toBeNull();
  expect(tour.steps.map(({ text }) => text)).toEqual([
    "Compact header",
    "Flag (bit 4) comes before Flag (bit 5).",
    "Payload (bits 6-25) continues on the next row.",
    "*** (bits 26-31) has no letters in its name."
  ]);
});

it("leaves an empty packet untouched", () => {
  const container = document.createElement("div");
  container.innerHTML = "<svg></svg>";

  annotatePacketElements(container, [{ id: "packet", kind: "group", label: "Packet" }]);

  expect(container.innerHTML).toBe("<svg></svg>");
});

it("highlights no field when Mermaid draws an unexpected number of rectangles", () => {
  const container = document.createElement("div");
  container.innerHTML = `<svg><g>${BLOCK.repeat(2)}</g></svg>`;

  annotatePacketElements(container, [
    { id: "packet", kind: "group", label: "Packet" },
    { id: "field-a", kind: "node", label: "A", renderMemberIds: ["field-a#0"] }
  ]);

  expect(container.querySelector<SVGElement>(".packet-frame")?.dataset.nodeId).toBe("packet");
  expect(container.querySelector(".packetBlock[data-node-id], .packetLabel[data-node-id]")).toBeNull();
});
