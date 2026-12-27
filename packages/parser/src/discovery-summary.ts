import { relative, resolve } from "node:path";

import type { DiagramType } from "@diagram-tour/core";

import { loadGeneratedCollectionEntries } from "./generated-tours.js";
import {
  MARKDOWN_DIAGRAM_FILE_SUFFIX,
  TOUR_FILE_SUFFIX,
  type LoadedCollectionEntry
} from "./parser-contracts.js";
import { collectSourcePaths } from "./source-path-discovery.js";
import { normalizePath } from "./tour-context.js";
import { removeKnownSuffix, shouldIgnoreGeneratedDiscoveryError } from "./tour-file-naming.js";

export interface DiscoveryCandidate {
  path: string;
  title: string;
  type: DiagramType;
}

export interface DiscoverySummary {
  authoredTourPaths: string[];
  markdownCandidates: DiscoveryCandidate[];
  scaffoldableCandidates: DiscoveryCandidate[];
  skippedCandidates: string[];
  standaloneCandidates: DiscoveryCandidate[];
}

type CandidateResult = DiscoveryCandidate | { skippedPath: string } | null;

export async function readDiscoverySummary(sourceRoot: string): Promise<DiscoverySummary> {
  const root = resolve(sourceRoot);
  const { diagramPaths, tourPaths } = await collectSourcePaths(root);
  const results = await Promise.all(diagramPaths.map((path) => readCandidate(root, path)));

  return createSummary(results, tourPaths.map((path) => readRelativePath(root, path)));
}

async function readCandidate(sourceRoot: string, absolutePath: string): Promise<CandidateResult> {
  try {
    const entries = await loadGeneratedCollectionEntries({ absolutePath, sourceRoot });

    return createCandidate(entries, readRelativePath(sourceRoot, absolutePath));
  } catch (error) {
    // Markdown without Mermaid is ordinary documentation, not a broken diagram.
    return shouldIgnoreGeneratedDiscoveryError(absolutePath, error)
      ? null
      : { skippedPath: readRelativePath(sourceRoot, absolutePath) };
  }
}

// Unsupported Mermaid types parse as a flowchart without elements, so there is nothing to focus.
function createCandidate(entries: LoadedCollectionEntry[], path: string): CandidateResult {
  const usable = entries.find((item) => item.entry.tour.diagram.elements.length > 0);

  return usable === undefined
    ? { skippedPath: path }
    : { path, title: usable.entry.title, type: usable.entry.tour.diagram.type };
}

function createSummary(results: CandidateResult[], authoredTourPaths: string[]): DiscoverySummary {
  const candidates = results.filter(isCandidate);
  const standaloneCandidates = candidates.filter((item) => !isMarkdown(item));

  return {
    authoredTourPaths,
    markdownCandidates: candidates.filter(isMarkdown),
    scaffoldableCandidates: onePerTour(standaloneCandidates.filter((item) => !hasSiblingTour(item, authoredTourPaths))),
    skippedCandidates: results.flatMap(readSkippedPath),
    standaloneCandidates
  };
}

function isCandidate(result: CandidateResult): result is DiscoveryCandidate {
  return result !== null && "path" in result;
}

function readSkippedPath(result: CandidateResult): string[] {
  return result !== null && "skippedPath" in result ? [result.skippedPath] : [];
}

function isMarkdown(candidate: DiscoveryCandidate): boolean {
  return candidate.path.endsWith(MARKDOWN_DIAGRAM_FILE_SUFFIX);
}

function hasSiblingTour(candidate: DiscoveryCandidate, tourPaths: string[]): boolean {
  return tourPaths.includes(`${removeKnownSuffix(candidate.path)}${TOUR_FILE_SUFFIX}`);
}

// name.mmd and name.mermaid would both scaffold name.tour.yaml.
function onePerTour(candidates: DiscoveryCandidate[]): DiscoveryCandidate[] {
  return [...new Map(candidates.map((item) => [removeKnownSuffix(item.path), item])).values()];
}

function readRelativePath(sourceRoot: string, absolutePath: string): string {
  return normalizePath(relative(sourceRoot, absolutePath));
}
