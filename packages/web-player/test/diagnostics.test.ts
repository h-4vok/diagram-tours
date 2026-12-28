import { describe, expect, it } from "vitest";

import { countDiagnosticIssues, createDiagnosticDisplayGroups } from "../src/lib/diagnostics";

const message = [
  'Step 1 focuses "strat", which is not in flow.mmd. Did you mean "start"?',
  "You can focus: a (Start), b (End), and many more names than a single line of the panel could ever have shown before"
].join("\n");

describe("diagnostics helpers", () => {
  it("shows each message once, with its place and a reference editors can open", () => {
    const groups = createDiagnosticDisplayGroups([
      {
        diagnostics: [
          { code: "ghost", location: { column: 4, line: 2 }, message },
          { code: null, location: null, message: "diagram path is required" }
        ],
        sourceId: "docs/broken.tour.yaml",
        sourcePath: "docs/broken.tour.yaml"
      }
    ]);

    expect(groups).toEqual([
      {
        issues: [
          { message, place: "Line 2, column 4", reference: "docs/broken.tour.yaml:2:4" },
          { message: "diagram path is required", place: null, reference: "docs/broken.tour.yaml" }
        ],
        path: "docs/broken.tour.yaml"
      }
    ]);
    expect(countDiagnosticIssues([...groups, ...groups])).toBe(4);
  });
});
