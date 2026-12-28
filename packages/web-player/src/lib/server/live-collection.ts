import { basename } from "node:path";

import type {
  ResolvedDiagramTourCollection,
  ResolvedDiagramTourCollectionEntry,
  SkippedResolvedDiagramTour
} from "@diagram-tour/core";
import { loadResolvedTourCollection, readSourceVersion } from "@diagram-tour/parser";

const lastCollections = new Map<string, ResolvedDiagramTourCollection>();

/**
 * Loads the tours as they are on disk. While someone edits, a file may be half-written: a tour that loaded before
 * then keeps its last good version, next to the diagnostics that say what is wrong with the new one.
 */
export async function loadLiveCollection(sourceTarget: string): Promise<ResolvedDiagramTourCollection> {
  const previous = lastCollections.get(sourceTarget);
  const collection = previous === undefined
    ? await loadResolvedTourCollection(sourceTarget)
    : await reloadCollection(sourceTarget, previous);

  lastCollections.set(sourceTarget, collection);

  return collection;
}

export function readLiveVersion(sourceTarget: string): Promise<string> {
  return readSourceVersion(sourceTarget, lastCollections.get(sourceTarget)?.entries ?? []);
}

async function reloadCollection(
  sourceTarget: string,
  previous: ResolvedDiagramTourCollection
): Promise<ResolvedDiagramTourCollection> {
  try {
    return keepBrokenTours(await loadResolvedTourCollection(sourceTarget, { allowEmpty: true }), previous);
  } catch (error) {
    return { entries: previous.entries, skipped: [createLoadFailure(sourceTarget, error)] };
  }
}

function keepBrokenTours(
  next: ResolvedDiagramTourCollection,
  previous: ResolvedDiagramTourCollection
): ResolvedDiagramTourCollection {
  const brokenPaths = new Set(next.skipped.map((skipped) => skipped.sourcePath));
  const kept = previous.entries.filter((entry) => isBroken(entry.sourcePath, brokenPaths));
  // Without its tour file, a diagram gets a generated tour at the same address.
  const entries = [...next.entries.filter((entry) => !hasSlug(kept, entry.slug)), ...kept];

  return {
    entries: entries.length === 0 ? previous.entries : entries.sort((left, right) => left.slug.localeCompare(right.slug)),
    skipped: next.skipped
  };
}

/** A Markdown file that no longer loads is reported once, for all the "file.md#block" tours it had. */
function isBroken(sourcePath: string, brokenPaths: Set<string>): boolean {
  return brokenPaths.has(sourcePath) || brokenPaths.has(sourcePath.replace(/#[^#]*$/u, ""));
}

function hasSlug(entries: ResolvedDiagramTourCollectionEntry[], slug: string): boolean {
  return entries.some((entry) => entry.slug === slug);
}

function createLoadFailure(sourceTarget: string, error: unknown): SkippedResolvedDiagramTour {
  const message = error instanceof Error ? error.message : String(error);

  return {
    // The prefix is an absolute path, which readers on other machines have no use for.
    diagnostics: [{ code: null, location: null, message: message.replace(/^Tour ".+?": /u, "") }],
    sourceId: sourceTarget,
    sourcePath: basename(sourceTarget)
  };
}
