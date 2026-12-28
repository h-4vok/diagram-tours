import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as parser from "@diagram-tour/parser";
import { loadLiveCollection, readLiveVersion } from "../src/lib/server/live-collection";

vi.mock("@diagram-tour/parser", { spy: true });

const DIAGRAM = "flowchart LR\n  a[A] --> b[B]\n";
let root = "";

const save = (name: string, content: string) => writeFile(join(root, name), content);
const saveTour = (text: string) =>
  save("flow.tour.yaml", `version: 1\ntitle: Flow\ndiagram: ./flow.mmd\nsteps:\n  - focus: [a]\n    text: ${text}\n`);

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "diagram-tours-live-"));
  await save("flow.mmd", DIAGRAM);
  await save("other.mmd", DIAGRAM);
  await saveTour("First");
});

afterEach(async () => {
  await rm(root, { force: true, recursive: true });
});

describe("live collection", () => {
  it("keeps the last good version of a broken tour until it is fixed", async () => {
    await loadLiveCollection(root);
    await save("flow.tour.yaml", "version: 1\nsteps:\n  - foc");

    for (const _attempt of [1, 2]) {
      const broken = await loadLiveCollection(root);

      expect(readTexts(broken)).toEqual(["flow: First", expect.stringContaining("other: ")]);
      expect(broken.skipped.map((item) => item.sourcePath)).toEqual(["flow.tour.yaml"]);
    }

    await saveTour("Second");
    const fixed = await loadLiveCollection(root);

    expect(readTexts(fixed)[0]).toBe("flow: Second");
    expect(fixed.skipped).toEqual([]);
  });

  it("keeps updating the other tours while a diagram is broken", async () => {
    await save("notes.md", "```mermaid\n" + DIAGRAM + "```\n\n```mermaid\n" + DIAGRAM + "```\n");
    const before = await loadLiveCollection(root);
    vi.mocked(parser.loadResolvedTourCollection).mockResolvedValueOnce({
      entries: before.entries.filter((entry) => !entry.sourcePath.startsWith("notes.md")),
      skipped: [{ diagnostics: [], sourceId: "notes.md", sourcePath: "notes.md" }]
    });

    expect((await loadLiveCollection(root)).entries).toEqual(before.entries);

    await save("other.mmd", "sequenceDiagram\n  participant a as A\n  a->>a: [a] Same id\n");
    await saveTour("Second");
    const broken = await loadLiveCollection(root);

    expect(broken.entries).toHaveLength(before.entries.length);
    expect(readTexts(broken)).toContain("flow: Second");
    expect(broken.skipped.map((item) => item.sourcePath)).toEqual(["other.mmd"]);
  });

  it("drops a removed tour, but never ends up without any", async () => {
    await loadLiveCollection(root);
    await rm(join(root, "other.mmd"));
    expect(readTexts(await loadLiveCollection(root))).toEqual(["flow: First"]);

    await rm(join(root, "flow.mmd"));
    await rm(join(root, "flow.tour.yaml"));
    expect(readTexts(await loadLiveCollection(root))).toEqual(["flow: First"]);
  });

  it.each([[new Error('Tour "C:/me/flow.mmd": locked'), "locked"], ["odd failure", "odd failure"]])(
    "reports a load that fails as a whole: %s",
    async (failure, message) => {
      await loadLiveCollection(root);
      vi.mocked(parser.loadResolvedTourCollection).mockRejectedValueOnce(failure);
      const collection = await loadLiveCollection(root);

      expect(collection.entries).toHaveLength(2);
      expect(collection.skipped[0]?.diagnostics[0]?.message).toBe(message);
    }
  );

  it("still fails when there was never anything to show", async () => {
    await expect(loadLiveCollection(join(root, "missing"))).rejects.toThrow();
  });

  it("versions the sources", async () => {
    const before = await readLiveVersion(root);

    await loadLiveCollection(root);
    expect(await readLiveVersion(root)).toBe(before);
    await saveTour("Longer than before");
    expect(await readLiveVersion(root)).not.toBe(before);
  });
});

function readTexts(collection: Awaited<ReturnType<typeof loadLiveCollection>>): string[] {
  return collection.entries.map((entry) => `${entry.slug}: ${entry.tour.steps[0]?.text}`);
}
