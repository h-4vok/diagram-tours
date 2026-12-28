import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { formatCliError, formatCommand, formatProblems, loadTours, quoteArgument } from "../src/lib/report.js";

const ORIGINAL_CWD = process.cwd();

afterEach(() => process.chdir(ORIGINAL_CWD));

describe("suggested commands", () => {
  it.each([
    ["docs/flow.mmd", "docs/flow.mmd"],
    ["c#/ñandú.md#intro", "c#/ñandú.md#intro"],
    ["my docs/flow.mmd", '"my docs/flow.mmd"'],
    ["it's (new)", '"it\'s (new)"'],
    ["#draft", '"#draft"'],
    ["a,b", '"a,b"'],
    ["$HOME dir", "'$HOME dir'"],
    ["it's $5", "'it'\\''s $5'"],
    ["-draft.mmd", "./-draft.mmd"]
  ])("quotes %s", (path, expected) => {
    expect(quoteArgument(path)).toBe(expected);
  });

  it("leaves out the current directory", () => {
    expect(formatCommand("serve", ".", ["--open"])).toBe("diagram-tours serve --open");
  });
});

describe("loadTours", () => {
  it("suggests a first tour for a directory without diagrams", async () => {
    process.chdir(await mkdtemp(join(tmpdir(), "diagram-tours-report-")));

    await expect(loadTours(process.cwd())).rejects.toThrow(
      "No diagrams in this folder (.mmd, .mermaid, .md).\nNext: diagram-tours init first.tour.yaml"
    );
  });
});

describe("formatProblems", () => {
  it("drops terminal escape sequences that come from files", () => {
    const diagnostics = [{ code: null, location: null, message: "Bad \u001b[31mid\nNext\u0007 line" }];

    expect(formatProblems([{ diagnostics, sourceId: resolve("a.mmd"), sourcePath: "a.mmd" }])).toBe(
      "✗ a.mmd\n  Bad [31mid\n  Next line\n"
    );
  });
});

describe("formatCliError", () => {
  it("shortens absolute paths and names the broken file first", () => {
    const path = resolve("docs/bad.mmd").replaceAll("\\", "/");

    expect(formatCliError(new Error(`Tour "${path}": Broken.`))).toBe("✗ docs/bad.mmd\n  Broken.");
    expect(formatCliError("boom")).toBe("boom");
  });
});
