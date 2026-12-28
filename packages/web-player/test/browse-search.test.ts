import { describe, expect, it } from "vitest";

import { searchEntry } from "../src/lib/browse-search";
import { createEntry } from "./fixtures/create-entry";

const entry = createEntry({
  elements: ["Edge Gateway", "Orders<br/>database", "Audit log"],
  slug: "payments/overview",
  steps: [
    { text: "The whole picture." },
    { focus: ["Edge Gateway"], text: "Every request that a customer makes on the site enters through `one door` only." },
    { focus: ["Orders<br/>database"], text: "Orders are kept here." }
  ],
  title: "Payments Platform"
});

describe("searchEntry", () => {
  it("ranks the title before the path, the type and the text inside", () => {
    const ranks = ["platform", "payments/", "flowchart", "whole", "pltf"].map(
      (query) => searchEntry(entry, query)?.rank
    );

    expect(ranks).toEqual([0, 1, 1, 2, 3]);
  });

  it("finds step text and shows it from close to the match", () => {
    expect(searchEntry(entry, " One Door ")?.match).toEqual({
      after: " only.",
      before: "…site enters through ",
      stepNumber: 2,
      text: "one door"
    });
  });

  it("finds the label of a focused element, with its line breaks as spaces", () => {
    expect(searchEntry(entry, "orders database")?.match).toEqual({
      after: "",
      before: "",
      stepNumber: 3,
      text: "Orders database"
    });
  });

  it("finds an element that no step focuses", () => {
    expect(searchEntry(entry, "audit")?.match?.stepNumber).toBeNull();
  });

  it("returns nothing for text the tour does not have", () => {
    expect(searchEntry(entry, "refund")).toBeNull();
    expect(searchEntry(entry, "zzz")).toBeNull();
  });
});
