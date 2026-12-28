import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { loadResolvedTourCollection, readSourceVersion } from "../src/index.js";
import { createTempDiagramDirectory, restoreParserTestState } from "./parser-test-support.js";

afterEach(restoreParserTestState);

const FLOW = "flowchart TD\n  start[Start] --> done[Done]\n";
const TOUR = "version: 1\ntitle: Flow\ndiagram: ../shared/flow.mmd\nsteps:\n  - focus: [start]\n    text: Go.\n";

describe("readSourceVersion", () => {
  it("changes when a source is saved, added, renamed or removed, and only then", async () => {
    const root = await createTempDiagramDirectory({ "flow.mmd": FLOW, "notes.txt": "one" });
    const read = () => readSourceVersion(root, []);
    const versions = [await read()];

    await writeFile(join(root, "notes.txt"), "not a source");
    await mkdir(join(root, "node_modules"));
    await writeFile(join(root, "node_modules", "dep.mmd"), FLOW);
    expect(await read()).toBe(versions[0]);

    await writeFile(join(root, "flow.mmd"), `${FLOW}  done --> start\n`);
    versions.push(await read());
    await writeFile(join(root, "more.md"), "# More");
    versions.push(await read());
    await rename(join(root, "more.md"), join(root, "other.md"));
    versions.push(await read());
    await rm(join(root, "other.md"));

    expect(new Set(versions).size).toBe(4);
    expect(await read()).toBe(versions[1]);
  });

  it("follows the diagram that a single tour reads from another directory", async () => {
    const root = await createTempDiagramDirectory({ "shared/flow.mmd": FLOW, "tours/flow.tour.yaml": TOUR });
    const target = join(root, "tours", "flow.tour.yaml");
    const { entries } = await loadResolvedTourCollection(target);
    const before = await readSourceVersion(target, entries);

    await writeFile(join(root, "shared", "flow.mmd"), `${FLOW}  done --> start\n`);
    const saved = await readSourceVersion(target, entries);

    await rm(join(root, "shared", "flow.mmd"));

    expect(new Set([before, saved, await readSourceVersion(target, entries)]).size).toBe(3);
  });
});
