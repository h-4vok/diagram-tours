import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, test } from "vitest";

const PACKAGES = resolve(__dirname, "../packages");

// `changeset publish` publishes with npm, which cannot install the `workspace:` protocol.
describe("publishable package manifests", () => {
  test.each(readdirSync(PACKAGES))("%s pins internal dependencies to publishable versions", (name) => {
    const { dependencies = {} } = JSON.parse(readFileSync(resolve(PACKAGES, name, "package.json"), "utf8"));

    expect(Object.values(dependencies).filter((range) => String(range).startsWith("workspace:"))).toEqual([]);
  });
});
