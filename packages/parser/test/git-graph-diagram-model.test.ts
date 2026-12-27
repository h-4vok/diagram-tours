import { describe, expect, it } from "vitest";

import { createDiagramModel, resolveLoadedTour } from "../src/diagram-model.js";
import { createGitGraphDiagramModel } from "../src/git-graph-diagram-model.js";
import { createTourContext } from "../src/tour-context.js";

function readTargets(lines: string[]): unknown[] {
  return createGitGraphDiagramModel(lines.join("\n")).elements.map(({ id, kind, label }) => [id, kind, label]);
}

describe("Git Graph model", () => {
  it("detects every header form", () => {
    const context = createTourContext("./tour.yaml");

    for (const header of ["gitGraph", "gitGraph:", "gitGraph TB:", "gitGraph LR"]) {
      expect(createDiagramModel(`${header}\n  commit`, context).type).toBe("gitGraph");
    }
  });

  it("keys branches by name and commits by explicit ID in source order", () => {
    const source = [
      "gitGraph",
      '  commit id: "Init" tag: "v1"',
      "  branch release/2.4 order: 3",
      "  commit id: 'It\\'s fixed' type: REVERSE",
      "  checkout main",
      '  merge release/2.4 id: "Ship" tag: "v2" type: HIGHLIGHT'
    ];
    const model = createGitGraphDiagramModel(source.join("\n"));

    expect(model.renderSource).toBe(source.join("\n"));
    expect(readTargets(source)).toEqual([
      ["branch-main", "group", "main"],
      ["Init", "node", "Init"],
      ["branch-release/2.4", "group", "release/2.4"],
      ["It's fixed", "node", "It's fixed"],
      ["Ship", "node", "Ship"]
    ]);
    expect(model.elements.map(({ renderMemberIds }) => renderMemberIds)).toEqual([[], ["v1"], [], [], ["v2"]]);
  });

  it("derives keys for commits, merges, and cherry-picks without their own ID", () => {
    expect(readTargets([
      "gitGraph",
      "  commit",
      '  commit "Positional"',
      "  branch dev",
      '  commit msg: "Named" %% commit "ignored"',
      '  commit id: "x"',
      "  switch main",
      "  merge dev",
      '  commit id: "merge-dev-into-main-2"',
      "  merge dev",
      '  cherry-pick id: "x"'
    ])).toEqual([
      ["branch-main", "group", "main"],
      ["commit-main-1", "node", "Commit 1 on main"],
      ["commit-main-2", "node", "Positional"],
      ["branch-dev", "group", "dev"],
      ["commit-dev-1", "node", "Named"],
      ["x", "node", "x"],
      ["merge-dev-into-main", "node", "Merge of dev into main"],
      ["merge-dev-into-main-2", "node", "merge-dev-into-main-2"],
      ["merge-dev-into-main-3", "node", "Merge of dev into main"],
      ["cherry-pick-x-onto-main", "node", "Cherry-pick of x onto main"]
    ]);
  });

  it("keeps Mermaid's drawing order, tags, and configured main branch", () => {
    const graph = ["gitGraph BT:", '  commit id: "a"', "  branch b", '  commit id: "c"', "  checkout trunk"];
    const picks = ['  cherry-pick id: "c"', '  cherry-pick id: "c" tag: ""', '  cherry-pick id: "c" tag: "copy"'];
    const model = createGitGraphDiagramModel(
      ["%%{init: {'gitGraph': {'mainBranchName': 'trunk'}}}%%", ...graph, ...picks].join("\n")
    );
    const commits = model.elements.filter(({ kind }) => kind === "node");

    expect(model.elements[0]?.id).toBe("branch-trunk");
    expect(commits.map(({ renderOrder }) => renderOrder)).toEqual([4, 3, 2, 1, 0]);
    expect(commits.slice(2).map(({ renderMemberIds }) => renderMemberIds)).toEqual([["cherry-pick:c"], [], ["copy"]]);
  });

  it("keeps only the latest commit when an ID repeats, as Mermaid does", () => {
    expect(readTargets(["gitGraph", '  commit id: "a"', '  commit id: "b"', '  commit id: "a"'])).toEqual([
      ["branch-main", "group", "main"],
      ["b", "node", "b"],
      ["a", "node", "a"]
    ]);
  });

  it("reports undeclared branches, unknown cherry-picks, and unknown references", () => {
    expect(() => createGitGraphDiagramModel("gitGraph\n  checkout dev")).toThrow('undeclared branch "dev"');
    expect(() => createGitGraphDiagramModel("gitGraph\n  merge dev")).toThrow('undeclared branch "dev"');
    expect(() => createGitGraphDiagramModel('gitGraph\n  cherry-pick id: "x"')).toThrow('undeclared commit "x"');
    expect(() => resolveLoadedTour({
      context: createTourContext("./git.tour.yaml"),
      diagramPath: "./git.mmd",
      diagramSource: "gitGraph\n  commit",
      rawTour: { diagram: "./git.mmd", steps: [{ focus: ["main"], text: "Main" }], title: "Git", version: 1 }
    })).toThrow('references unknown Mermaid commit ID, branch-<name>, or generated commit key "main"');
  });

  it("decodes entities in labels, keeps source IDs as keys, and ignores trailing comments", () => {
    expect(readTargets([
      "gitGraph %% commit",
      '  commit id: "fix #35;12 #quot;q#quot;" %% commit id: "no"',
      '  commit id: "#7 it\'s 50%% off"',
      '  branch "a #35;1"',
      '  commit id: "" %% empty'
    ])).toEqual([
      ["branch-main", "group", "main"],
      ["fix #35;12 #quot;q#quot;", "node", 'fix #12 "q"'],
      ["#7 it's 50%% off", "node", "#7 it's 50%% off"],
      ["branch-a #35;1", "group", "a #1"],
      ["commit-a #35;1-1", "node", "Commit 1 on a #1"]
    ]);
  });

  it("gives a branch key a suffix when an explicit commit ID already uses it", () => {
    expect(readTargets(["gitGraph", '  commit id: "branch-main"'])).toEqual([
      ["branch-main-2", "group", "main"],
      ["branch-main", "node", "branch-main"]
    ]);
  });

  it("reads the main branch only from configuration, including names with spaces", () => {
    const graph = ["gitGraph", "  %% mainBranchName: foo", '  commit id: "a"', "  branch x"];

    expect(readTargets([...graph, "  checkout main"])[0]).toEqual(["branch-main", "group", "main"]);
    expect(readTargets([
      "---",
      "config:",
      "  gitGraph:",
      "    mainBranchName: 'trunk line'",
      "---",
      ...graph,
      '  checkout "trunk line"'
    ])[0]).toEqual(["branch-trunk line", "group", "trunk line"]);
  });

  it("reads escaped control characters in commit IDs as whitespace", () => {
    expect(readTargets(["gitGraph", '  commit id: "a\\nb"'])[1]).toEqual(["a b", "node", "a b"]);
  });
});
