import { afterEach, describe, expect, it, vi } from "vitest";

import { safeStorage } from "../src/lib/safe-storage";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("safeStorage", () => {
  it("stores and reads values", () => {
    safeStorage.setItem("key", "value");

    expect(safeStorage.getItem("key")).toBe("value");
  });

  it("remembers nothing when the browser blocks storage", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });

    expect(() => safeStorage.setItem("key", "value")).not.toThrow();
    expect(safeStorage.getItem("key")).toBeNull();
  });
});
