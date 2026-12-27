import { describe, expect, it } from "vitest";

import { createDiagramModel, resolveLoadedTour } from "../src/diagram-model.js";
import { createPacketDiagramModel } from "../src/packet-diagram-model.js";
import { createTourContext } from "../src/tour-context.js";

describe("Packet Diagram model", () => {
  it("detects both packet headers", () => {
    const context = createTourContext("./tour.yaml");

    expect(createDiagramModel('packet\n0-7: "A"', context).type).toBe("packet");
    expect(createDiagramModel('packet-beta\n0-7: "A"', context).type).toBe("packet");
  });

  it("keeps name and bit range together for ranges, single bits, and relative widths", () => {
    const source = [
      "packet",
      "title UDP packet",
      '0-15: "Source Port"',
      '16: "SYN"',
      "+15: 'Say \\'hi\\''",
      '+64: "Data"',
      '96-103: "Data"',
      '+1: "***"'
    ].join("\n");
    const model = createPacketDiagramModel(source);

    expect(model.renderSource).toBe(source);
    expect(model.elements.map(({ id, kind, label, renderMemberIds }) => [id, kind, label, renderMemberIds?.length])).toEqual([
      ["packet", "group", "UDP packet", undefined],
      ["field-source-port", "node", "Source Port (bits 0-15)", 1],
      ["field-syn", "node", "SYN (bit 16)", 1],
      ["field-say-hi", "node", "Say 'hi' (bits 17-31)", 1],
      ["field-data", "node", "Data (bits 32-95)", 2],
      ["field-data-2", "node", "Data (bits 96-103)", 1],
      ["field-bit-104", "node", "*** (bit 104)", 1]
    ]);
  });

  it("falls back to a generic packet label", () => {
    expect(createPacketDiagramModel('packet\n0-7: "A"').elements[0]?.label).toBe("Packet");
  });

  it("reads the row width and the title from configuration", () => {
    const frontmatter = createPacketDiagramModel(
      '---\ntitle: "From frontmatter"\nconfig:\n  packet:\n    bitsPerRow: 8\n---\npacket\n0-15: "A"\n16-23: "B"'
    );
    const directive = createPacketDiagramModel(
      '---\ntitle: Hidden\n---\n%%{init: {"packet": {"bitsPerRow": 4}}}%%\npacket\ntitle Shown\n0-7: "A"\n8-9: "B"'
    );

    expect(frontmatter.elements[0]?.label).toBe("From frontmatter");
    expect(frontmatter.elements[1]?.renderMemberIds).toHaveLength(2);
    expect(directive.elements[0]?.label).toBe("Shown");
    expect(directive.elements[1]?.renderMemberIds).toHaveLength(2);
  });

  it("reports unknown references with the expected key kind", () => {
    expect(() => resolveLoadedTour({
      context: createTourContext("./packet.tour.yaml"),
      diagramPath: "./packet.mmd",
      diagramSource: 'packet\n0-7: "A"',
      rawTour: { diagram: "./packet.mmd", steps: [{ focus: ["A"], text: "A" }], title: "Packet", version: 1 }
    })).toThrow('references unknown Mermaid packet key or field-<name> key "A"');
  });

  it("decodes Mermaid entities, keeps quotes, and ignores trailing comments", () => {
    const model = createPacketDiagramModel([
      "packet %% 0-7: \"no\"",
      "title 'Reply' to #35;1 %% note",
      '0-7: "#35; seq #amp; #quot;ack#quot;" %% 8-15: "no"',
      '8-15: "#1 it\'s 50 %% full"'
    ].join("\n"));

    expect(model.elements.map(({ id, label }) => [id, label])).toEqual([
      ["packet", "'Reply' to #1"],
      ["field-seq-ack", '# seq & "ack" (bits 0-7)'],
      ["field-1-it-s-50-full", "#1 it's 50 %% full (bits 8-15)"]
    ]);
  });

  it("reads settings and titles only from where Mermaid does", () => {
    const model = createPacketDiagramModel([
      "---",
      "title: Reply # internal note",
      "config:",
      "  title: Wrong",
      "---",
      "%% bitsPerRow: 8",
      "packet",
      "accDescr {",
      "  title Also wrong",
      "}",
      '0-31: "bitsPerRow: 4"'
    ].join("\n"));

    expect(model.elements[0]?.label).toBe("Reply");
    expect(model.elements[1]?.renderMemberIds).toHaveLength(1);
  });

  it("draws escaped control characters as whitespace", () => {
    expect(createPacketDiagramModel('packet\n0-7: "Source\\nPort"\n8-15: "a\\tb \\\\"').elements.slice(1)).toMatchObject([
      { id: "field-source-port", label: "Source Port (bits 0-7)" },
      { id: "field-a-b", label: "a b \\ (bits 8-15)" }
    ]);
  });
});
