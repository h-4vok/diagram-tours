import { describe, expect, it } from "vitest";

import { readDiagramConfig } from "../src/diagram-source.js";

describe("Diagram configuration", () => {
  it("merges the frontmatter with init directives, which win", () => {
    const source = [
      "---",
      "config:",
      "  packet:",
      "    bitsPerRow: 8",
      "    rowHeight: 20",
      "---",
      "%%{init: {'packet': {'bitsPerRow': 16}, 'gitGraph': {'mainBranchName': 'trunk'}}}%%",
      "packet"
    ].join("\n");

    expect(readDiagramConfig(source, "packet")).toEqual({ bitsPerRow: 16, rowHeight: 20 });
    expect(readDiagramConfig(source, "gitGraph")).toEqual({ mainBranchName: "trunk" });
    expect(readDiagramConfig('%%{initialize:{"packet":{"bitsPerRow":4}}}%%\npacket', "packet")).toEqual({ bitsPerRow: 4 });
    expect(readDiagramConfig("%%{init: {'config': {'bitsPerRow': 8}}}%%\npacket", "packet")).toEqual({ bitsPerRow: 8 });
  });

  it("ignores comments, unrelated directives, and settings that are not a mapping", () => {
    expect(readDiagramConfig("%% init: { packet: { bitsPerRow: 4 } }\n%%{wrap}%%\npacket", "packet")).toEqual({});
    expect(readDiagramConfig("---\nconfig: 3\n---\npacket", "packet")).toEqual({});
  });
});
