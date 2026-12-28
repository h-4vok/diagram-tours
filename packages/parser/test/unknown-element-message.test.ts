import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { DiagramElement } from "@diagram-tour/core";
import { describe, expect, it } from "vitest";

import { createDiagramModel, createElementIndex } from "../src/diagram-model.js";
import { readMarkdownBlocks } from "../src/markdown-blocks.js";
import { createTourContext } from "../src/tour-context.js";
import { createUnknownElementMessage } from "../src/unknown-element-message.js";

const EXAMPLES = fileURLToPath(new URL("../../../examples", import.meta.url));
const CONTEXT = createTourContext("flow.tour.yaml");
const TYPE_COUNT = 20;

describe("unknown element messages", () => {
  it("names the step, the reference, the diagram, and the valid IDs with labels", () => {
    expect(readMessage("zzz", [["a", "Start"], ["b", "End"]])).toBe(
      'Tour "flow.tour.yaml": Step 1 focuses "zzz", which is not in flow.mmd.\nYou can focus: a (Start), b (End)'
    );
    expect(readMessage("zzz", [["a", "a"]], "text")).toContain(
      'Step 1 mentions "{{zzz}}", which is not in flow.mmd.\nYou can mention: a'
    );
  });

  it.each([
    ["strat", 'Did you mean "start"? '],
    ["START", 'Did you mean "start"? '],
    ["Review order", 'Did you mean "r1"? ']
  ])("suggests the closest ID or label for %s", (typed, suggestion) => {
    expect(readMessage(typed, [["r1", "Review order"], ["start", "Begin"]])).toContain(suggestion);
  });

  it.each(["x", "payments"])("does not guess for %s", (typed) => {
    expect(readMessage(typed, [["a", "Start"], ["b", "End"]])).not.toContain("Did you mean");
  });

  it("caps long lists and long labels", () => {
    const elements = Array.from({ length: 10 }, (_, index): [string, string] => [`n${index}`, `Line<br/>${"x".repeat(60)}`]);
    const message = readMessage("unknown", elements);

    expect(message).toContain(`n0 (Line ${"x".repeat(32)}...)`);
    expect(message).toContain("n7 (");
    expect(message).not.toContain("n8 (");
    expect(message).toContain(", and 2 more");
  });

  it("says when the diagram has nothing to point to", () => {
    expect(readMessage("a", [])).toContain("flow.mmd has nothing that a step can point to.");
  });

  it("lists focusable IDs for every diagram type in the examples", () => {
    const types = new Set<string>();

    for (const source of readExampleSources()) {
      const model = createDiagramModel(source, CONTEXT);
      const elementIndex = createElementIndex(model.elements, model.type);
      const message = createUnknownElementMessage({
        context: CONTEXT, diagramPath: "example.mmd", elementId: "?", elementIndex, kind: "focus", stepIndex: 1
      });

      expect(message).toContain(`You can focus: ${model.elements[0]!.id}`);
      types.add(model.type);
    }

    expect(types.size).toBe(TYPE_COUNT);
  });
});

function readExampleSources(): string[] {
  const paths = readdirSync(EXAMPLES, { encoding: "utf8", recursive: true });
  const read = (path: string): string => readFileSync(resolve(EXAMPLES, path), "utf8");

  return [
    ...paths.filter((path) => path.endsWith(".mmd")).map(read),
    ...paths.filter((path) => path.endsWith(".md")).flatMap((path) => readMarkdownBlocks(read(path), path).map((block) => block.source))
  ];
}

function readMessage(elementId: string, elements: Array<[string, string]>, kind: "focus" | "text" = "focus"): string {
  return createUnknownElementMessage({
    context: CONTEXT,
    diagramPath: "./docs/flow.mmd",
    elementId,
    elementIndex: new Map(elements.map(([id, label]): [string, DiagramElement] => [id, { id, kind: "node", label }])),
    kind,
    stepIndex: 1
  });
}
