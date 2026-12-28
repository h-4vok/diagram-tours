import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { validateInitTarget, validateTargetPath, validateValidationTarget } from "../src/lib/target.js";

const ORIGINAL_CWD = process.cwd();
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

beforeEach(() => {
  process.chdir(REPO_ROOT);
});

afterEach(() => {
  process.chdir(ORIGINAL_CWD);
});

describe("validateTargetPath", () => {
  it("accepts a directory target", () => {
    expect(validateTargetPath("./examples")).toContain("examples");
  });

  it("accepts a tour file target", () => {
    expect(validateTargetPath("./examples/flowchart/checkout-payment-flow.tour.yaml")).toContain(
      "payment-flow.tour.yaml"
    );
  });

  it("accepts a mermaid diagram target", () => {
    expect(validateTargetPath("./examples/flowchart/checkout-payment-flow.mmd")).toContain(
      "payment-flow.mmd"
    );
  });

  it("accepts a .mermaid diagram target", async () => {
    const directory = await mkdtemp(join(tmpdir(), "diagram-tours-cli-"));
    const target = join(directory, "preview.mermaid");

    await writeFile(target, "flowchart LR\n  start[Start] --> finish[Finish]");

    expect(validateTargetPath(target)).toContain("preview.mermaid");
  });

  it("accepts a markdown diagram target", async () => {
    const directory = await mkdtemp(join(tmpdir(), "diagram-tours-cli-"));
    const target = join(directory, "preview.md");

    await writeFile(
      target,
      ["# Preview", "", "```mermaid", "flowchart LR", "  start[Start] --> finish[Finish]", "```"].join(
        "\n"
      )
    );

    expect(validateTargetPath(target)).toContain("preview.md");
  });

  it("rejects missing paths", () => {
    expect(() => validateTargetPath("./missing")).toThrow("Path does not exist:");
  });

  it("rejects unsupported files", () => {
    expect(() => validateTargetPath("./package.json")).toThrow(
      "Expected a .tour.yaml, .mmd, .mermaid, .md file, or a directory:"
    );
  });

  it("accepts a validation directory target", () => {
    expect(validateValidationTarget("./examples")).toContain("examples");
  });

  it("defaults validation to the current working directory", () => {
    expect(validateValidationTarget(null)).toBe(REPO_ROOT);
  });

  it("accepts a validation tour file target", () => {
    expect(validateValidationTarget("./examples/flowchart/checkout-payment-flow.tour.yaml")).toContain(
      "payment-flow.tour.yaml"
    );
  });

  it("rejects diagram files for validation", () => {
    expect(() => validateValidationTarget("./examples/flowchart/checkout-payment-flow.mmd")).toThrow(
      "Expected a .tour.yaml file or a directory:"
    );
  });

  it("accepts mermaid files for init", () => {
    expect(validateInitTarget("./examples/flowchart/checkout-payment-flow.mmd")).toContain("payment-flow.mmd");
  });

  it("accepts markdown files for init", async () => {
    const directory = await mkdtemp(join(tmpdir(), "diagram-tours-cli-"));
    const target = join(directory, "preview.md");

    await writeFile(target, "# Preview");

    expect(validateInitTarget(target)).toContain("preview.md");
  });

  it("accepts markdown fragment targets for init", async () => {
    const directory = await mkdtemp(join(tmpdir(), "diagram-tours-cli-"));
    const target = join(directory, "preview.md");

    await writeFile(target, "# Preview");

    expect(validateInitTarget(`${target}#overview`)).toContain("preview.md#overview");
  });

  it("keeps a # in a folder name out of the fragment", () => {
    expect(validateInitTarget("c#/first.tour.yaml")).toBe(resolve(REPO_ROOT, "c#/first.tour.yaml"));
  });

  it("accepts tour files for empty init", () => {
    expect(validateInitTarget("./examples/flowchart/checkout-payment-flow.tour.yaml")).toContain("payment-flow.tour.yaml");
  });

  it("rejects non-markdown fragments for init", () => {
    expect(() => validateInitTarget("./examples/flowchart/checkout-payment-flow.mmd#overview")).toThrow(
      "Expected a .mmd, .mermaid, .md, or .tour.yaml file for init:"
    );
  });

  it("suggests a .tour.yaml target when init receives a missing simple stem", () => {
    expect(() => validateInitTarget("cosa")).toThrow(
      "Path does not exist: cosa\nNext: diagram-tours init cosa.tour.yaml"
    );
  });

  it("does not suggest scaffold creation when init receives a missing path-like target", () => {
    expect(() => validateInitTarget("cosa/cosa2")).toThrow("Path does not exist: cosa/cosa2");
    expect(() => validateInitTarget("cosa/cosa2")).not.toThrow("Next:");
  });
});
