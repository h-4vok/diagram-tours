import { resolve } from "node:path";
import { loadResolvedTour } from "@diagram-tour/parser";
import { expect, it } from "vitest";

import { annotateBlockElements } from "../../src/lib/mermaid/block";

it("maps the fixture blocks, groups, and connectors onto their rendered shapes", async () => {
  const tour = await loadResolvedTour(resolve(process.cwd(), "test/fixtures/block/layout-regressions.tour.yaml"));
  const container = document.createElement("div");
  container.innerHTML = [
    '<svg aria-roledescription="block"><g class="block">',
    '<g class="node" id="entry"></g><g class="node" id="decide"></g><g class="node" id="flow"></g>',
    '<g class="node" id="zone"></g><g class="node" id="inner"></g>',
    '<g class="node" id="id-random-1"></g><g class="node" id="loose"></g>',
    '<path id="1-entry-decide"></path>',
    '<path id="2-entry-decide"></path><g class="edgeLabel" id="again"></g>',
    '<path id="3-entry-decide"></path>',
    '<path id="1-decide-zone"></path><g class="edgeLabel"></g>',
    "</g></svg>"
  ].join("");

  annotateBlockElements(container, tour.diagram.elements);

  const targets = Array.from(container.querySelectorAll<SVGElement>("[data-node-id]"), (element) => element.dataset.nodeId);
  expect(targets).toEqual([
    "entry",
    "decide",
    "flow",
    "zone",
    "inner",
    "loose",
    "relationship-entry-to-decide-unlabeled",
    "relationship-entry-to-decide-again",
    "relationship-entry-to-decide-again",
    "relationship-entry-to-decide-unlabeled-2",
    "relationship-decide-to-zone-approve",
    "relationship-decide-to-zone-approve"
  ]);
  expect(container.querySelector("#id-random-1[data-node-id]")).toBeNull();
  expect(tour.steps.map(({ text }) => text)).toEqual([
    "Zone keeps Store inside.",
    "Entry gate → Approve?: again",
    "flow has no visible label."
  ]);
});

it("highlights no connector when Mermaid draws an unexpected number of them", () => {
  const container = document.createElement("div");
  container.innerHTML = '<svg><g class="block"><g id="a"></g><path id="1-a-a"></path><path id="2-a-a"></path></g></svg>';

  annotateBlockElements(container, [
    { id: "a", kind: "node", label: "A", renderId: "a" },
    { id: "missing", kind: "node", label: "Missing", renderId: "missing" },
    { id: "relationship-a-to-a-unlabeled", kind: "relationship", label: "A → A", renderId: "1-a-a" }
  ]);

  expect(Array.from(container.querySelectorAll<SVGElement>("[data-node-id]"), ({ id }) => id)).toEqual(["a"]);
});
