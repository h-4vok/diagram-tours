import { afterEach, describe, expect, it } from "vitest";

import { validateResolvedTourTargets } from "../src/index.js";
import { createTempTour, normalizePath, restoreParserTestState } from "./parser-test-support.js";

afterEach(restoreParserTestState);

describe("@diagram-tour/parser semantic diagnostics", () => {
  it("accumulates multiple semantic issues from one authored file with locations", async () => {
    const invalidFilePath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Broken Tour",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - ghost",
        "    text: >",
        "      The {{ghost}} node is missing."
      ].join("\n")
    });

    const report = await validateResolvedTourTargets([invalidFilePath]);

    expect(report).toMatchObject({
      total: 1,
      valid: 0
    });
    expect(report.issues).toEqual([
      {
        diagnostic: {
          code: null,
          location: { column: 9, line: 7 },
          message: expect.stringContaining('Step 1 focuses "ghost", which is not in')
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      },
      {
        diagnostic: {
          code: null,
          location: { column: 11, line: 8 },
          message: expect.stringContaining('Step 1 mentions "{{ghost}}", which is not in')
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      }
    ]);
  });

  it("reports a non-object authored document with a root location", async () => {
    const invalidFilePath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: ["- version: 1", "- title: Broken Tour"].join("\n")
    });

    const report = await validateResolvedTourTargets([invalidFilePath]);

    expect(report.issues).toEqual([
      {
        diagnostic: {
          code: null,
          location: { column: 1, line: 1 },
          message: "A tour file needs four fields: version, title, diagram, and steps."
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      }
    ]);
  });

  it("reports authored root field issues with precise locations", async () => {
    const invalidFilePath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: ["version:", "  major: 1", "title:", "diagram:", "steps: wrong"].join("\n")
    });

    const report = await validateResolvedTourTargets([invalidFilePath]);

    expect(report.issues).toEqual([
      {
        diagnostic: {
          code: null,
          location: { column: 3, line: 2 },
          message: "Add this line: version: 1"
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      },
      {
        diagnostic: {
          code: null,
          location: { column: 7, line: 3 },
          message: "Add a title, for example: title: Payment flow"
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      },
      {
        diagnostic: {
          code: null,
          location: { column: 9, line: 4 },
          message: "Add the diagram path, for example: diagram: ./payment-flow.mmd"
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      },
      {
        diagnostic: {
          code: null,
          location: { column: 8, line: 5 },
          message: "Add at least one step under steps."
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      }
    ]);
  });

  it("reports authored step structure issues with precise locations", async () => {
    const invalidFilePath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Broken Steps",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - nope",
        "  - focus: ghost",
        "    text:"
      ].join("\n")
    });

    const report = await validateResolvedTourTargets([invalidFilePath]);

    expect(report.issues).toEqual([
      {
        diagnostic: {
          code: null,
          location: { column: 5, line: 6 },
          message: "Step 1 needs a focus list and a text."
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      },
      {
        diagnostic: {
          code: null,
          location: { column: 12, line: 7 },
          message: "Step 2 needs a focus list, for example: focus: [some_id]. Use focus: [] for an overview."
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      },
      {
        diagnostic: {
          code: null,
          location: { column: 10, line: 8 },
          message: "Step 2 needs a text."
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      }
    ]);
  });

  it("reports invalid focus values with precise locations", async () => {
    const invalidFilePath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Broken Focus",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - api_gateway",
        "      - ''",
        "    text: >",
        "      {{ghost}} still repeats {{ghost}}."
      ].join("\n")
    });

    const report = await validateResolvedTourTargets([invalidFilePath]);

    expect(report.issues).toEqual([
      {
        diagnostic: {
          code: null,
          location: { column: 9, line: 8 },
          message: "Step 1 has a focus item that is not an ID. Put numbers in quotes and remove empty items."
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      }
    ]);
  });

  it("dedupes repeated unknown text references from one authored step", async () => {
    const invalidFilePath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Broken Text",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - api_gateway",
        "    text: >",
        "      {{ghost}} still repeats {{ghost}}."
      ].join("\n")
    });

    const report = await validateResolvedTourTargets([invalidFilePath]);

    expect(report.issues).toEqual([
      {
        diagnostic: {
          code: null,
          location: { column: 11, line: 8 },
          message: expect.stringContaining('Step 1 mentions "{{ghost}}", which is not in')
        },
        sourceId: normalizePath(invalidFilePath),
        sourcePath: "tour.tour.yaml"
      }
    ]);
  });

  it("reports yaml syntax errors with line and column and stops semantic accumulation", async () => {
    const invalidFilePath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Broken Tour",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus: [ghost",
        "    text: >",
        "      The {{ghost}} node is missing."
      ].join("\n")
    });

    const report = await validateResolvedTourTargets([invalidFilePath]);

    expect(report.issues).toHaveLength(1);
    expect(report.issues[0]).toMatchObject({
      diagnostic: {
        code: expect.any(String),
        location: {
          column: expect.any(Number),
          line: expect.any(Number)
        }
      },
      sourceId: normalizePath(invalidFilePath),
      sourcePath: "tour.tour.yaml"
    });
  });
});
