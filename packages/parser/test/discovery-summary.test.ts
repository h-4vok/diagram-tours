import { afterEach, describe, expect, it } from "vitest";

import { readDiscoverySummary } from "../src/index.js";
import { createTempDiagramDirectory, restoreParserTestState } from "./parser-test-support.js";

afterEach(restoreParserTestState);

const FLOW = "flowchart TD\n  start[Start] --> done[Done]\n";

describe("readDiscoverySummary", () => {
  it("separates standalone, markdown, authored, scaffoldable, and skipped files", async () => {
    const root = await createTempDiagramDirectory({
      "authored.mmd": FLOW,
      "authored.tour.yaml": "version: 1",
      "broken.mmd": "architecture-beta\n  service a_b(server)[A]\n  service c(server)[C]\n  a_b:R --> L:c\n  a_b:R --> L:c\n",
      "gantt.mmd": "gantt\n  title Plan\n",
      "docs/flows.md": `# Release Flow\n\n\`\`\`mermaid\n${FLOW}\`\`\`\n`,
      "docs/notes.md": "# Notes\n\nNo diagrams here.\n",
      "fresh.mermaid": FLOW
    });

    await expect(readDiscoverySummary(root)).resolves.toEqual({
      authoredTourPaths: ["authored.tour.yaml"],
      markdownCandidates: [{ path: "docs/flows.md", title: "Release Flow", type: "flowchart" }],
      scaffoldableCandidates: [{ path: "fresh.mermaid", title: "Fresh", type: "flowchart" }],
      skippedCandidates: ["broken.mmd", "gantt.mmd"],
      standaloneCandidates: [
        { path: "authored.mmd", title: "Authored", type: "flowchart" },
        { path: "fresh.mermaid", title: "Fresh", type: "flowchart" }
      ]
    });
  });

  it("offers one scaffold per tour file when two diagrams share a stem", async () => {
    const root = await createTempDiagramDirectory({ "dup.mermaid": FLOW, "dup.mmd": FLOW });

    const summary = await readDiscoverySummary(root);

    expect(summary.standaloneCandidates).toHaveLength(2);
    expect(summary.scaffoldableCandidates.map((item) => item.path)).toEqual(["dup.mmd"]);
  });

  it("returns empty lists for a directory without diagrams", async () => {
    const root = await createTempDiagramDirectory({
      ".diagram-tours/instructions.md": `\`\`\`mermaid\n${FLOW}\`\`\`\n`,
      "README.md": "# Nothing yet\n"
    });

    await expect(readDiscoverySummary(root)).resolves.toEqual({
      authoredTourPaths: [],
      markdownCandidates: [],
      scaffoldableCandidates: [],
      skippedCandidates: [],
      standaloneCandidates: []
    });
  });
});
