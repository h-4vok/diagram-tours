import { describe, expect, it } from "vitest";

import { createHomeGroups, findTourToResume, formatStepCount, readFolderLabel, readOnlyEntry } from "../src/lib/tour-home";
import { createEntry } from "./fixtures/create-entry";

function createEntries(count: number, readFolder: (index: number) => string) {
  return Array.from({ length: count }, (_, index) =>
    createEntry({
      slug: `tour-${index}`,
      sourcePath: `${readFolder(index)}tour-${index}.tour.yaml`,
      type: index % 2 === 0 ? "pie" : "flowchart"
    })
  );
}

describe("tour-home", () => {
  it("only skips the choice when there is a single tour", () => {
    const entry = createEntry({ slug: "a" });

    expect(readOnlyEntry([entry])).toBe(entry);
    expect(readOnlyEntry([])).toBeNull();
    expect(readOnlyEntry([entry, createEntry({ slug: "b" })])).toBeNull();
  });

  it("lists a short collection by title, without headings", () => {
    const [group, ...rest] = createHomeGroups([createEntry({ slug: "b" }), createEntry({ slug: "a", type: "pie" })], []);

    expect(rest).toEqual([]);
    expect(group.title).toBeNull();
    expect(group.tours.map((tour) => [tour.title, tour.kind.label])).toEqual([["a", "Pie chart"], ["b", "Flowchart"]]);
  });

  it("groups a long collection by the author's folders", () => {
    const groups = createHomeGroups(createEntries(10, (index) => (index < 5 ? "docs/payments/" : "")), []);

    expect(groups.map((group) => [group.title, group.tours.length])).toEqual([["docs / payments", 5], ["Top level", 5]]);
  });

  it("groups by kind of diagram when folders do not help", () => {
    const readTitles = (readFolder: (index: number) => string) =>
      createHomeGroups(createEntries(10, readFolder), []).map((group) => group.title);

    expect(readTitles((index) => `folder-${index}/`)).toEqual(["Processes and flows", "Charts and numbers"]);
    expect(readTitles(() => "docs/")).toEqual(["Processes and flows", "Charts and numbers"]);
  });

  it("offers to continue only a tour left halfway", () => {
    const entries = ["a", "b", "c", "d"].map((slug) => createEntry({ slug }));
    const visits = [
      { slug: "removed", step: 2 },
      { slug: "a", step: 9 },
      { slug: "b", step: 3 },
      { slug: "d", step: 2 },
      { slug: "c", step: 2 }
    ];
    const groups = createHomeGroups(entries, visits);

    expect(groups[0].tours.map((tour) => tour.resumeStep)).toEqual([null, null, 2, 2]);
    expect(findTourToResume(groups, visits)?.slug).toBe("d");
    expect(findTourToResume(groups, [])).toBeNull();
  });

  it("writes counts and folders for people", () => {
    expect([formatStepCount(1), formatStepCount(2)]).toEqual(["1 step", "2 steps"]);
    expect(readFolderLabel("docs/payments/flow.mmd")).toBe("docs / payments");
  });
});
