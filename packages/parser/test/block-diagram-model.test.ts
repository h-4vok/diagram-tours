import { describe, expect, it } from "vitest";

import { createBlockDiagramModel } from "../src/block-diagram-model.js";
import { createDiagramModel, resolveLoadedTour } from "../src/diagram-model.js";
import { createTourContext } from "../src/tour-context.js";

describe("Block Diagram model", () => {
  it("detects both headers without claiming flowchart blocks", () => {
    const context = createTourContext("./tour.yaml");

    expect(createDiagramModel("block-beta\n  a", context).type).toBe("block");
    expect(createDiagramModel("block\n  a", context).type).toBe("block");
    expect(createDiagramModel("flowchart LR\n  block --> a", context).type).toBe("flowchart");
  });

  it("extracts every named block with its visible label and preserves the source", () => {
    const source = [
      "---",
      "title: Not a block",
      "---",
      "block-beta",
      "  columns 3",
      "  %% hidden --> comment",
      '  a["A <b>one</b>"]:2 space:2 b(("Bold")) c',
      '  arrow<["&nbsp;"]>(right, down)',
      '  block:zone["Zone"]:2',
      "    columns auto",
      '    inner[("Store")] space',
      "  end",
      "  block",
      "    loose",
      "  end",
      "  classDef hot fill:#f96",
      "  class a hot",
      "  style b stroke:#333"
    ].join("\n");
    const model = createBlockDiagramModel(source);

    expect(model.renderSource).toBe(source);
    expect(model.elements.map(({ id, kind, label }) => [id, kind, label])).toEqual([
      ["a", "node", "A one"],
      ["b", "node", "Bold"],
      ["c", "node", "c"],
      ["arrow", "node", "arrow"],
      ["zone", "group", "Zone"],
      ["inner", "node", "Store"],
      ["loose", "node", "loose"]
    ]);
  });

  it("merges repeated block IDs and keeps the latest explicit label", () => {
    const model = createBlockDiagramModel([
      "block-beta",
      "  zone --> a",
      '  a["First"]',
      '  a["Second"]',
      "  block:zone",
      "    b",
      "  end"
    ].join("\n"));

    expect(model.elements.slice(0, 3).map(({ id, kind, label }) => [id, kind, label])).toEqual([
      ["zone", "group", "zone"],
      ["a", "node", "Second"],
      ["b", "node", "b"]
    ]);
  });

  it("keys connectors by endpoints and label and mirrors Mermaid's per-pair edge IDs", () => {
    const model = createBlockDiagramModel([
      "block-beta",
      '  a["Alpha"] b["Beta"]',
      "  a --> b",
      '  a-- "Sends it" -->b',
      "  a --- b",
      '  a -. "Sends it" -.-> b',
      "  b --x a"
    ].join("\n"));

    expect(model.elements.slice(2).map(({ id, kind, label, renderId }) => [id, kind, label, renderId])).toEqual([
      ["relationship-a-to-b-unlabeled", "relationship", "Alpha → Beta", "1-a-b"],
      ["relationship-a-to-b-sends-it", "relationship", "Alpha → Beta: Sends it", "2-a-b"],
      ["relationship-a-to-b-unlabeled-2", "relationship", "Alpha → Beta", "3-a-b"],
      ["relationship-a-to-b-sends-it-2", "relationship", "Alpha → Beta: Sends it", "4-a-b"],
      ["relationship-b-to-a-unlabeled", "relationship", "Beta → Alpha", "1-b-a"]
    ]);
  });

  it("only targets what Mermaid draws for chained or dangling links", () => {
    expect(createBlockDiagramModel("block-beta\n  a --> b --> c").elements.map(({ id }) => id)).toEqual(["c"]);
    expect(createBlockDiagramModel("block-beta\n  a -->").elements.map(({ id }) => id)).toEqual(["a"]);
    expect(createBlockDiagramModel("block-beta\n  --> a").elements.map(({ id }) => id)).toEqual(["a"]);
  });

  it("reports unknown references with the expected key kinds", () => {
    expect(() => resolveLoadedTour({
      context: createTourContext("./block.tour.yaml"),
      diagramPath: "./block.mmd",
      diagramSource: "block-beta\n  a",
      rawTour: { diagram: "./block.mmd", steps: [{ focus: ["missing"], text: "Missing" }], title: "Block", version: 1 }
    })).toThrow('references unknown Mermaid block ID or connector key "missing"');
  });

  it("decodes Mermaid entities and keeps quotes, hashes, and percent signs in labels", () => {
    const { elements } = createBlockDiagramModel([
      "block",
      '  a["x #quot;q#quot; #35;1 #amp; #lt;z#gt;"] b["#1 it\'s 50 %% off"]',
      '  a-- "#35;2" -->b'
    ].join("\n"));

    expect(elements.map(({ id, label }) => [id, label])).toEqual([
      ["a", 'x "q" #1 & <z>'],
      ["b", "#1 it's 50 %% off"],
      ["relationship-a-to-b-2", 'x "q" #1 & <z> → #1 it\'s 50 %% off: #2']
    ]);
  });

  it("reads a trailing comment as blocks, because Mermaid 11.13 draws it that way", () => {
    expect(createBlockDiagramModel('block\n  %% hidden\n  a["A"] %% note').elements.map(({ id }) => id)).toEqual([
      "a",
      "%%",
      "note"
    ]);
  });

  it.each([
    ['a["A"]-->b["B"]', "A → B"],
    ['a(("A"))-->b{"B"}', "A → B"],
    ['a["A"]-- "go" -->b', "A → b: go"],
    ['a["A"]--"go"---b(("B"))', "A → B: go"],
    ['a--"one"-->b', "a → b: one"],
    ['a-- "one" x--xb', "a → b: one"],
    ['a["A"]-.->b("B")', "A → B"],
    ['a{{"A"}}<-->b[("B")]', "A → B"],
    ['a((("A")))--ob>"B"]', "A → B"],
    ['a<["A"]>(right)-->b[/"B"/]', "A → B"],
    ['a ["A"]:2-->b(["B"]):2', "A → B"]
  ])("separates shapes from adjacent links in %s", (statement, relationship) => {
    const { elements } = createBlockDiagramModel(`block\n  ${statement}`);

    expect(elements.map(({ id }) => id).slice(0, 2)).toEqual(["a", "b"]);
    expect(elements.slice(2).map(({ label }) => label)).toEqual([relationship]);
  });
});
