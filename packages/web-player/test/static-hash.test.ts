import { describe, expect, it } from "vitest";

import { decodeHashPath } from "../src/lib/static-hash";

describe("decodeHashPath", () => {
  it("restores slugs the browser percent-encoded", () => {
    expect(decodeHashPath("/my%20flows/sign%20up")).toBe("/my flows/sign up");
  });

  it("keeps a literal percent sign that is not an escape", () => {
    expect(decodeHashPath("/100%")).toBe("/100%");
  });
});
