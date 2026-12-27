import type { DiagramElement } from "@diagram-tour/core";

import { normalizeTextContent, setDiagramElementDataset } from "./rendered-element";

const COMMIT_CLASS_PREFIX = /^commit (?:commit-(?:merge|reverse) )?/u;
const COMMIT_CLASS_SUFFIX =
  / (?:commit\d commit-highlight-inner|commit-highlight\d commit-highlight-outer|commit-cherry-pick|commit\d)$/u;
const SHAPES_PER_TAG = 3;

type RenderedCommit = { commit: DiagramElement; renderedId: string };

export function annotateGitGraphElements(container: HTMLElement, elements: DiagramElement[]): void {
  const commits = elements
    .filter(({ kind }) => kind === "node")
    .sort((left, right) => (left.renderOrder as number) - (right.renderOrder as number));

  annotateBranches(container, elements.filter(({ kind }) => kind === "group"));
  annotateCommits(container, commits);
}

function annotateBranches(container: HTMLElement, branches: DiagramElement[]): void {
  container.querySelectorAll<SVGElement>(".branchLabel").forEach((label) => {
    const branch = branches.find((candidate) => normalizeText(candidate.label) === normalizeTextContent(label));

    if (branch !== undefined) {
      setDiagramElementDataset(label, branch);
      setDiagramElementDataset(label.previousElementSibling as SVGElement, branch);
    }
  });
}

/** Shapes carry no source reference, so an unexpected count means the order cannot be trusted. */
function annotateCommits(container: HTMLElement, commits: DiagramElement[]): void {
  const bullets = [...groupBulletShapes(container)];

  if (bullets.length !== commits.length) {
    return;
  }
  bullets.forEach(([, shapes], index) => setDiagramElementDataset(wrapCommitBullet(shapes), commits[index]!));
  annotateCommitLabels(
    Array.from(container.querySelectorAll<SVGElement>(".commit-labels > *")),
    bullets.map(([renderedId], index) => ({ commit: commits[index]!, renderedId }))
  );
}

function annotateCommitLabels(labels: SVGElement[], commits: RenderedCommit[]): void {
  const remaining = [...labels];
  const matches = commits.map((rendered) => ({ ...rendered, labels: takeCommitLabels(remaining, rendered) }));

  if (remaining.length === 0) {
    matches.forEach((match) => match.labels.forEach((label) => setDiagramElementDataset(label, match.commit)));
  }
}

/** A commit is drawn as one to five sibling shapes that only share the commit ID in their class. */
function groupBulletShapes(container: HTMLElement): Map<string, SVGElement[]> {
  const groups = new Map<string, SVGElement[]>();

  container.querySelectorAll<SVGElement>(".commit-bullets > *").forEach((shape) => {
    const renderedId = (shape.getAttribute("class") as string)
      .replace(COMMIT_CLASS_PREFIX, "")
      .replace(COMMIT_CLASS_SUFFIX, "");

    groups.set(renderedId, [...(groups.get(renderedId) ?? []), shape]);
  });

  return groups;
}

function wrapCommitBullet(shapes: SVGElement[]): SVGElement {
  const bullet = document.createElementNS("http://www.w3.org/2000/svg", "g");

  bullet.classList.add("commit-bullet");
  bullet.dataset.branchIndex = readBranchIndex(shapes[0]!);
  shapes[0]!.before(bullet);
  bullet.append(...shapes);

  return bullet;
}

/** The branch number ends the class list, after the commit ID, which can itself look like `commit1`. */
function readBranchIndex(shape: SVGElement): string {
  const [index] = /\d(?= commit-highlight-outer$|$)/u.exec(shape.getAttribute("class") as string) ?? [""];

  return index;
}

/** Labels follow commit order: an optional ID label, then a flag, a hole, and a text for each tag. */
function takeCommitLabels(labels: SVGElement[], { commit, renderedId }: RenderedCommit): SVGElement[] {
  const idLabels = labels
    .slice(0, 1)
    .filter((label) => label.matches("g") && normalizeTextContent(label) === normalizeText(renderedId));

  return labels.splice(0, idLabels.length + (commit.renderMemberIds as string[]).length * SHAPES_PER_TAG);
}

function normalizeText(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}
