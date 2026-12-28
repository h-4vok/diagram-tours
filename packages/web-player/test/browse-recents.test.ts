import { beforeEach, describe, expect, it } from "vitest";

import {
  MAX_RECENT_SLUGS,
  MAX_STORED_VISITS,
  readRecentSlugs,
  readStoredVisits,
  RECENT_STORAGE_KEY,
  rememberVisit,
  writeStoredVisits
} from "../src/lib/browse-recents";

describe("browse-recents", () => {
  beforeEach(() => window.localStorage.clear());

  it("reads back the visits it wrote", () => {
    writeStoredVisits(window.localStorage, [{ slug: "payment-flow", step: 3 }]);

    expect(readStoredVisits(window.localStorage)).toEqual([{ slug: "payment-flow", step: 3 }]);
  });

  it("reads the bare slugs of earlier versions and drops malformed or repeated values", () => {
    window.localStorage.setItem(
      RECENT_STORAGE_KEY,
      JSON.stringify(["payment-flow", { slug: "payment-flow", step: 2 }, 42, null, { slug: "x", step: "2" }, { step: 1 }])
    );

    expect(readStoredVisits(window.localStorage)).toEqual([{ slug: "payment-flow", step: 1 }]);
  });

  it.each([null, "{broken", '{"slug":"payment-flow"}'])("returns nothing for the stored value %s", (value) => {
    expect(readStoredVisits({ getItem: () => value, setItem: () => undefined })).toEqual([]);
  });

  it("moves the current tour to the front with its step", () => {
    const visits = [{ slug: "refund-flow", step: 2 }, { slug: "payment-flow", step: 1 }];

    expect(rememberVisit(visits, { slug: "payment-flow", step: 4 })).toEqual([
      { slug: "payment-flow", step: 4 },
      { slug: "refund-flow", step: 2 }
    ]);
  });

  it("keeps the reached step when a tour is opened without one", () => {
    expect(rememberVisit([{ slug: "payment-flow", step: 4 }], { slug: "payment-flow", step: null })).toEqual([
      { slug: "payment-flow", step: 4 }
    ]);
    expect(rememberVisit([], { slug: "payment-flow", step: null })).toEqual([{ slug: "payment-flow", step: 1 }]);
  });

  it("stores more visits than the Recent list shows, up to a limit", () => {
    const visits = Array.from({ length: MAX_STORED_VISITS }, (_, index) => ({ slug: `tour-${index}`, step: 1 }));
    const next = rememberVisit(visits, { slug: "latest", step: 1 });

    expect(next).toHaveLength(MAX_STORED_VISITS);
    expect(readRecentSlugs(next)).toHaveLength(MAX_RECENT_SLUGS);
    expect(readRecentSlugs(next)[0]).toBe("latest");
  });
});
