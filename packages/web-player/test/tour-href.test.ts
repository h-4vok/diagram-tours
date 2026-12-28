import { afterEach, describe, expect, it, vi } from "vitest";

import { createTourHref, isStaticRuntime } from "../src/lib/tour-href";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("tour-href", () => {
  it("links to a route when a server renders the player", () => {
    expect(isStaticRuntime()).toBe(false);
    expect(createTourHref("payments/overview")).toBe("/payments/overview");
    expect(createTourHref("my flows/C#", 3)).toBe("/my%20flows/C%23?step=3");
  });

  it("links to a hash when the page carries its own tours", () => {
    vi.stubGlobal("__DIAGRAM_TOUR_DATA__", {});

    expect(createTourHref("payments/overview", 2)).toBe("#/payments/overview?step=2");
    expect(createTourHref("")).toBe("#/");
  });

  it("links to a hash in a static build that fetches its tours", () => {
    vi.stubEnv("PUBLIC_DIAGRAM_TOUR_STATIC", "true");

    expect(isStaticRuntime()).toBe(true);
  });
});
