import { describe, expect, it } from "vitest";

import { decodeMermaidEntities, encodeMermaidEntities } from "../src/mermaid-entities.js";

describe("Mermaid entities", () => {
  it("removes the syntax characters of an entity until it is decoded", () => {
    const encoded = encodeMermaidEntities("#quot;Go#quot; #35;1 R#amp;D # note;");

    expect(encoded.match(/[#;]/gu)).toEqual(["#", ";"]);
    expect(decodeMermaidEntities(encoded)).toBe('"Go" #1 R&D # note;');
  });

  it("returns unknown names and impossible character codes to their source form", () => {
    const source = "#nosuch; #constructor; #99999999;";

    expect(decodeMermaidEntities(encodeMermaidEntities(source))).toBe(source);
  });
});
