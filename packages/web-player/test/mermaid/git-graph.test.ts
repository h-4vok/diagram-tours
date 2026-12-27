import { resolve } from "node:path";
import { loadResolvedTour } from "@diagram-tour/parser";
import { expect, it } from "vitest";

import { annotateGitGraphElements } from "../../src/lib/mermaid/git-graph";

const TAG = '<polygon class="tag-label-bkg"></polygon><circle class="tag-hole"></circle><text class="tag-label"></text>';

function branch(name: string): string {
  return `<rect class="branchLabelBkg"></rect><g class="branchLabel"><text>${name}</text></g>`;
}

function label(id: string): string {
  return `<g><rect class="commit-label-bkg"></rect><text class="commit-label">${id}</text></g>`;
}

function readIds(container: HTMLElement, selector: string): Array<string | undefined> {
  return Array.from(container.querySelectorAll<SVGElement>(selector), (element) => element.dataset.nodeId);
}

it("maps the bottom-to-top fixture onto bullets, labels, tags, and branch labels", async () => {
  const tour = await loadResolvedTour(resolve(process.cwd(), "test/fixtures/git-graph/commit-kinds.tour.yaml"));
  const container = document.createElement("div");
  container.innerHTML = [
    `<svg><g class="commit-bullets"></g><g class="commit-labels"></g><g>${branch("trunk")}${branch("team work")}${branch("other")}</g>`,
    '<g class="commit-bullets">',
    '<circle class="commit last commit1"></circle>',
    '<circle class="commit 5-abc1234 commit-cherry-pick"></circle><line class="commit 5-abc1234 commit-cherry-pick"></line>',
    '<circle class="commit 4-abc1234 commit0"></circle><circle class="commit commit-merge 4-abc1234 commit0"></circle>',
    '<rect class="commit 3-abc1234 commit-highlight1 commit-highlight-outer"></rect>',
    '<rect class="commit 3-abc1234 commit1 commit-highlight-inner"></rect>',
    '<circle class="commit a b commit1"></circle><path class="commit commit-reverse a b commit1"></path>',
    '<circle class="commit 1-abc1234 commit0"></circle>',
    '<circle class="commit a commit0"></circle>',
    '</g><g class="commit-labels">',
    label("last"),
    label("3-abc1234"),
    label("a b"),
    label("1-abc1234"),
    label("a"),
    TAG,
    TAG,
    "</g></svg>"
  ].join("");

  annotateGitGraphElements(container, tour.diagram.elements);

  expect(readIds(container, ".commit-bullet")).toEqual([
    "last",
    "cherry-pick-a-onto-team work",
    "merge-team work-into-trunk",
    "commit-team work-2",
    "a b",
    "commit-trunk-2",
    "a"
  ]);
  expect(container.querySelectorAll('.commit-bullet[data-node-id="commit-team work-2"] > rect')).toHaveLength(2);
  expect(readIds(container, ".commit-labels > g")).toEqual(["last", "commit-team work-2", "a b", "commit-trunk-2", "a"]);
  expect(readIds(container, ".commit-labels > :not(g)")).toEqual(Array(6).fill("a"));
  expect(readIds(container, ".branchLabelBkg")).toEqual(["branch-trunk", "branch-team work", undefined]);
  expect(readIds(container, ".branchLabel")).toEqual(["branch-trunk", "branch-team work", undefined]);
  expect(tour.steps.map(({ text }) => text)).toEqual([
    "team work starts with a b.",
    "Commit 2 on trunk and Tidy up have no explicit ID.",
    "Merge of team work into trunk, then Cherry-pick of a onto team work."
  ]);
});

it("highlights no commit when Mermaid draws an unexpected number of them", () => {
  const container = document.createElement("div");
  container.innerHTML = `<svg><g class="commit-bullets"><circle class="commit a commit0"></circle></g><g class="commit-labels">${label("a")}</g></svg>`;

  annotateGitGraphElements(container, []);

  expect(container.querySelector("[data-node-id]")).toBeNull();
});

it("highlights only the bullets when labels cannot be matched", () => {
  const container = document.createElement("div");
  container.innerHTML = `<svg><g class="commit-bullets"><circle class="commit a commit0"></circle></g><g class="commit-labels">${label("other")}</g></svg>`;

  annotateGitGraphElements(container, [{ id: "a", kind: "node", label: "a", renderMemberIds: [], renderOrder: 0 }]);

  expect(readIds(container, ".commit-bullet")).toEqual(["a"]);
  expect(container.querySelector(".commit-labels [data-node-id]")).toBeNull();
});

it("reads the branch color from the end of the class list, never from the commit ID", () => {
  const container = document.createElement("div");
  container.innerHTML = [
    '<svg><g class="commit-bullets"><circle class="commit commit1 commit0"></circle>',
    '<rect class="commit commit5 commit4 commit-highlight2 commit-highlight-outer"></rect>',
    '<circle class="commit 3-abc1234 commit-cherry-pick"></circle></g></svg>'
  ].join("");

  annotateGitGraphElements(container, ["commit1", "commit5 commit4", "copy"].map((id, renderOrder) => (
    { id, kind: "node", label: id, renderMemberIds: [], renderOrder }
  )));

  expect(Array.from(container.querySelectorAll<SVGElement>(".commit-bullet"), ({ dataset }) => dataset.branchIndex)).toEqual([
    "0",
    "2",
    ""
  ]);
});
