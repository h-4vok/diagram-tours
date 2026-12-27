import type { DiagramElement } from "@diagram-tour/core";

import { decodeSourceText, readDiagramConfig, stripDiagramMetadata, unquoteMermaidString } from "./diagram-source.js";
import type { DiagramModel } from "./parser-contracts.js";
import { uniqueId } from "./requirement-diagram-model.js";

const HEADER_PATTERN = /^\s*gitGraph\b[ \t]*(?:LR|TB|BT)?[ \t]*:?/u;
const BOTTOM_TO_TOP_PATTERN = /^\s*gitGraph[ \t]+BT\b/u;
const STATEMENT_PATTERN = /^[ \t]*(?<command>commit|branch|merge|checkout|switch|cherry-pick)\b(?<rest>.*)$/gmu;
const ARGUMENT_PATTERN = /%%.*$|(?:(?<name>[a-z]+):\s*)?(?<value>"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^\s"'%]+)/gu;
const POSITIONAL = "";

type GitGraphTarget = {
  branch: string;
  fallbackKey: string;
  id: string | undefined;
  kind: "group" | "node";
  label: string;
  tags: string[];
};
type GitGraphState = { branch: string; branches: Set<string>; targets: GitGraphTarget[] };
type StatementArguments = Map<string, string[]>;
type StatementReader = (state: GitGraphState, args: StatementArguments) => void;

const STATEMENT_READERS: Record<string, StatementReader> = {
  branch: readBranch,
  checkout: readCheckout,
  "cherry-pick": readCherryPick,
  commit: readCommit,
  merge: readMerge,
  switch: readCheckout
};

export function createGitGraphDiagramModel(source: string): DiagramModel {
  const graph = stripDiagramMetadata(source);
  const state: GitGraphState = { branch: "", branches: new Set(), targets: [] };

  addBranch(state, readMainBranch(source));
  for (const { groups } of graph.replace(HEADER_PATTERN, "").matchAll(STATEMENT_PATTERN)) {
    const { command, rest } = groups as { command: string; rest: string };
    STATEMENT_READERS[command]!(state, readArguments(rest));
  }

  return {
    elements: createGitGraphElements(state.targets, BOTTOM_TO_TOP_PATTERN.test(graph)),
    renderSource: source,
    type: "gitGraph"
  };
}

function readMainBranch(source: string): string {
  return String(readDiagramConfig(source, "gitGraph").mainBranchName ?? "main");
}

function createGitGraphElements(targets: GitGraphTarget[], isBottomToTop: boolean): DiagramElement[] {
  const usedIds = new Set(targets.flatMap(({ id }) => id ?? []));
  const commits = targets.filter(({ kind }) => kind === "node");
  /* Mermaid draws a bottom-to-top graph from the newest commit to the oldest. */
  const drawn = isBottomToTop ? commits.reverse() : commits;

  return targets.map((target) => ({
    id: target.id ?? uniqueId(target.fallbackKey, usedIds),
    kind: target.kind,
    label: decodeSourceText(target.label),
    renderMemberIds: target.tags,
    renderOrder: drawn.indexOf(target)
  }));
}

function readArguments(source: string): StatementArguments {
  const args: StatementArguments = new Map();
  const matches = [...source.matchAll(ARGUMENT_PATTERN)].filter(([text]) => !text.startsWith("%"));

  for (const { groups } of matches) {
    const { name = POSITIONAL, value } = groups as { name?: string; value: string };
    args.set(name, [...readValues(args, name), unquoteMermaidString(value)]);
  }

  return args;
}

function readValues(args: StatementArguments, name: string): string[] {
  return args.get(name) ?? [];
}

function readBranch(state: GitGraphState, args: StatementArguments): void {
  addBranch(state, readBranchName(args));
}

function readCheckout(state: GitGraphState, args: StatementArguments): void {
  state.branch = readDeclaredBranch(state, args);
}

function readCommit(state: GitGraphState, args: StatementArguments): void {
  const position = state.targets.filter(({ branch, kind }) => kind === "node" && branch === state.branch).length + 1;
  const message = [...readValues(args, "msg"), ...readValues(args, POSITIONAL)].at(-1);

  addCommit(state, args, {
    fallbackKey: `commit-${state.branch}-${position}`,
    label: message ?? `Commit ${position} on ${state.branch}`
  });
}

function readMerge(state: GitGraphState, args: StatementArguments): void {
  const branch = readDeclaredBranch(state, args);

  addCommit(state, args, {
    fallbackKey: `merge-${branch}-into-${state.branch}`,
    label: `Merge of ${branch} into ${state.branch}`
  });
}

/** The `id` of a cherry-pick names the copied commit; Mermaid generates the ID of the copy. */
function readCherryPick(state: GitGraphState, args: StatementArguments): void {
  const source = readValues(args, "id").join("");
  const tags = readValues(args, "tag");

  assertDeclared(state.targets.some(({ id, kind }) => kind === "node" && id === source), `commit "${source}"`);
  addCommit(state, new Map([["tag", tags.length === 0 ? [`cherry-pick:${source}`] : tags.filter(Boolean)]]), {
    fallbackKey: `cherry-pick-${source}-onto-${state.branch}`,
    label: `Cherry-pick of ${source} onto ${state.branch}`
  });
}

function addBranch(state: GitGraphState, branch: string): void {
  state.branch = branch;
  state.branches.add(branch);
  state.targets.push({ branch, fallbackKey: `branch-${branch}`, id: undefined, kind: "group", label: branch, tags: [] });
}

function addCommit(
  state: GitGraphState,
  args: StatementArguments,
  fallback: Pick<GitGraphTarget, "fallbackKey" | "label">
): void {
  /* An empty ID counts as no ID in Mermaid. */
  const id = readValues(args, "id").filter(Boolean).at(-1);

  /* Mermaid only keeps the latest commit when an ID repeats. */
  state.targets = state.targets.filter((target) => id === undefined || target.id !== id);
  state.targets.push({
    branch: state.branch,
    fallbackKey: fallback.fallbackKey,
    id,
    kind: "node",
    label: id ?? fallback.label,
    tags: readValues(args, "tag")
  });
}

function readBranchName(args: StatementArguments): string {
  return readValues(args, POSITIONAL).join(" ");
}

function readDeclaredBranch(state: GitGraphState, args: StatementArguments): string {
  const branch = readBranchName(args);
  assertDeclared(state.branches.has(branch), `branch "${branch}"`);

  return branch;
}

function assertDeclared(isDeclared: boolean, reference: string): void {
  if (!isDeclared) {
    throw new Error(`Git graph references undeclared ${reference}. Declare it on an earlier line.`);
  }
}
