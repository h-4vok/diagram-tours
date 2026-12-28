import { stat } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";

import type { ResolvedDiagramTourCollection, ResolvedDiagramTourCollectionEntry, SkippedResolvedDiagramTour } from "@diagram-tour/core";

import { loadAuthoredTourDocument } from "./authored-tour-loader.js";
import { ARCHITECTURE_CONNECTION_IDENTITY_MESSAGE } from "./architecture-diagram-model.js";
import { loadGeneratedCollectionEntries } from "./generated-tours.js";
import { createDiagramSourceId } from "./markdown-blocks.js";
import {
  NO_VALID_TOURS_MESSAGE,
  MARKDOWN_DIAGRAM_FILE_SUFFIX,
  TOUR_FILE_SUFFIX,
  type LoadedCollectionEntry,
  type MarkdownBlock
} from "./parser-contracts.js";
import { createSkippedTourEntry } from "./skipped-tour.js";
import { collectSourcePaths } from "./source-path-discovery.js";
import { createSlug, shouldIgnoreGeneratedDiscoveryError } from "./tour-file-naming.js";
import { createTourContext, ensureContextualError, invariant, normalizePath } from "./tour-context.js";

export async function loadResolvedTourCollection(
  sourceTarget: string,
  options: { allowEmpty?: boolean } = {}
): Promise<ResolvedDiagramTourCollection> {
  const absoluteTarget = resolve(sourceTarget);
  const targetStats = await stat(absoluteTarget);

  if (targetStats.isFile()) {
    return loadTargetFile(absoluteTarget, options.allowEmpty === true);
  }

  const collection = await readDiscoveredTourCollection(absoluteTarget);
  assertCollectionHasEntries(collection, options.allowEmpty === true, absoluteTarget);

  return collection;
}

async function loadTargetFile(
  absolutePath: string,
  allowEmpty: boolean
): Promise<ResolvedDiagramTourCollection> {
  return allowEmpty ? readSingleEntryCollection(absolutePath) : createSingleEntryCollection(absolutePath);
}

function assertCollectionHasEntries(
  collection: ResolvedDiagramTourCollection,
  allowEmpty: boolean,
  absoluteTarget: string
): void {
  if (allowEmpty || collection.entries.length > 0) {
    return;
  }

  invariant(false, `${NO_VALID_TOURS_MESSAGE} in source target "${normalizePath(absoluteTarget)}".`);
}

async function readSingleEntryCollection(
  absolutePath: string
): Promise<ResolvedDiagramTourCollection> {
  try {
    return await createSingleEntryCollection(absolutePath);
  } catch (error) {
    return {
      entries: [],
      skipped: [createSkippedTourEntry(absolutePath, dirname(absolutePath), error)]
    };
  }
}

export async function readDiscoveredTourCollection(
  sourceRoot: string
): Promise<ResolvedDiagramTourCollection> {
  return createDiscoveredTourCollection(sourceRoot);
}

async function createSingleEntryCollection(
  absolutePath: string
): Promise<ResolvedDiagramTourCollection> {
  const sourceRoot = dirname(absolutePath);
  if (absolutePath.endsWith(MARKDOWN_DIAGRAM_FILE_SUFFIX)) {
    return createSingleMarkdownCollection(absolutePath, sourceRoot);
  }

  const entries = await createCollectionEntries({ absolutePath, sourceRoot });

  return {
    entries: entries.map((item) => item.entry),
    skipped: []
  };
}

async function createSingleMarkdownCollection(
  absolutePath: string,
  sourceRoot: string
): Promise<ResolvedDiagramTourCollection> {
  const skipped: SkippedResolvedDiagramTour[] = [];
  const entries = await loadGeneratedCollectionEntries({
    absolutePath,
    onSkippedMarkdownBlock: (block, error) => skipped.push(createSkippedMarkdownBlockEntry({
      absolutePath,
      block,
      error,
      sourceRoot
    })),
    sourceRoot
  });

  return {
    entries: entries.map((item) => item.entry),
    skipped
  };
}

async function createDiscoveredTourCollection(
  sourceRoot: string
): Promise<ResolvedDiagramTourCollection> {
  const discoveredPaths = await collectSourcePaths(sourceRoot);
  const result = createDiscoveredCollectionResult();
  const authoredDiagramPaths = await appendAuthoredDiscoveryResults({
    result,
    sourceRoot,
    tourPaths: discoveredPaths.tourPaths
  });

  await appendGeneratedDiscoveryResults({
    authoredDiagramPaths,
    diagramPaths: discoveredPaths.diagramPaths,
    result,
    sourceRoot
  });
  result.entries.sort((left, right) => left.slug.localeCompare(right.slug));

  return result;
}

function createDiscoveredCollectionResult(): {
  entries: ResolvedDiagramTourCollectionEntry[];
  skipped: SkippedResolvedDiagramTour[];
} {
  return {
    entries: [],
    skipped: []
  };
}

async function appendAuthoredDiscoveryResults(input: {
  result: {
    entries: ResolvedDiagramTourCollectionEntry[];
    skipped: SkippedResolvedDiagramTour[];
  };
  sourceRoot: string;
  tourPaths: string[];
}): Promise<Set<string>> {
  const authoredDiagramPaths = new Set<string>();

  for (const absoluteTourPath of input.tourPaths) {
    const ownedDiagramSourceIds = await appendDiscoveredTourResult({
      absolutePath: absoluteTourPath,
      result: input.result,
      sourceRoot: input.sourceRoot
    });

    addOwnedDiagramPaths(authoredDiagramPaths, ownedDiagramSourceIds);
  }

  return authoredDiagramPaths;
}

function addOwnedDiagramPaths(
  authoredDiagramPaths: Set<string>,
  ownedDiagramSourceIds: string[] | null
): void {
  if (ownedDiagramSourceIds === null) {
    return;
  }

  for (const ownedDiagramSourceId of ownedDiagramSourceIds) {
    authoredDiagramPaths.add(ownedDiagramSourceId);
  }
}

async function appendGeneratedDiscoveryResults(input: {
  authoredDiagramPaths: Set<string>;
  diagramPaths: string[];
  result: {
    entries: ResolvedDiagramTourCollectionEntry[];
    skipped: SkippedResolvedDiagramTour[];
  };
  sourceRoot: string;
}): Promise<void> {
  for (const absoluteDiagramPath of input.diagramPaths) {
    const loadedEntries = await tryLoadGeneratedDiscoveryEntries({
      absoluteDiagramPath,
      result: input.result,
      sourceRoot: input.sourceRoot
    });

    if (loadedEntries === null) {
      continue;
    }

    input.result.entries.push(
      ...loadedEntries
        .filter((item) => !input.authoredDiagramPaths.has(item.sourceId))
        .map((item) => item.entry)
    );
  }
}

async function tryLoadGeneratedDiscoveryEntries(input: {
  absoluteDiagramPath: string;
  result: {
    entries: ResolvedDiagramTourCollectionEntry[];
    skipped: SkippedResolvedDiagramTour[];
  };
  sourceRoot: string;
}): Promise<LoadedCollectionEntry[] | null> {
  try {
    return await loadGeneratedCollectionEntries({
      absolutePath: input.absoluteDiagramPath,
      onSkippedMarkdownBlock: (block, error) => input.result.skipped.push(createSkippedMarkdownBlockEntry({
        absolutePath: input.absoluteDiagramPath,
        block,
        error,
        sourceRoot: input.sourceRoot
      })),
      sourceRoot: input.sourceRoot
    });
  } catch (error) {
    if (handleGeneratedDiscoveryError(input, error)) { return null; }
    throw ensureContextualError(error, createTourContext(input.absoluteDiagramPath));
  }
}

function createSkippedMarkdownBlockEntry(input: {
  absolutePath: string;
  block: MarkdownBlock;
  error: Error;
  sourceRoot: string;
}): SkippedResolvedDiagramTour {
  const skipped = createSkippedTourEntry(input.absolutePath, input.sourceRoot, input.error);
  return {
    ...skipped,
    sourceId: createDiagramSourceId(input.absolutePath, input.block.id),
    sourcePath: `${skipped.sourcePath}#${input.block.id}`
  };
}

function handleGeneratedDiscoveryError(
  input: { absoluteDiagramPath: string; result: { skipped: SkippedResolvedDiagramTour[] }; sourceRoot: string },
  error: unknown
): boolean {
  if (shouldIgnoreGeneratedDiscoveryError(input.absoluteDiagramPath, error)) { return true; }
  if (!isSkippedArchitectureCollision(error)) { return false; }
  input.result.skipped.push(createSkippedTourEntry(input.absoluteDiagramPath, input.sourceRoot, error));
  return true;
}

function isSkippedArchitectureCollision(error: unknown): boolean {
  return error instanceof Error && error.message === ARCHITECTURE_CONNECTION_IDENTITY_MESSAGE;
}

async function appendDiscoveredTourResult(input: {
  absolutePath: string;
  result: {
    entries: ResolvedDiagramTourCollectionEntry[];
    skipped: SkippedResolvedDiagramTour[];
  };
  sourceRoot: string;
}): Promise<string[] | null> {
  try {
    const loadedEntries = await createCollectionEntries({
      absolutePath: input.absolutePath,
      sourceRoot: input.sourceRoot
    });

    input.result.entries.push(...loadedEntries.map((item) => item.entry));

    return loadedEntries.map((item) => item.sourceId);
  } catch (error) {
    input.result.skipped.push(createSkippedTourEntry(input.absolutePath, input.sourceRoot, error));

    return null;
  }
}

async function createCollectionEntries(input: {
  absolutePath: string;
  sourceRoot: string;
}): Promise<LoadedCollectionEntry[]> {
  return input.absolutePath.endsWith(TOUR_FILE_SUFFIX)
    ? [await createAuthoredCollectionEntry(input)]
    : await loadGeneratedCollectionEntries(input);
}

async function createAuthoredCollectionEntry(input: {
  absolutePath: string;
  sourceRoot: string;
}): Promise<LoadedCollectionEntry> {
  const sourcePath = normalizePath(relative(input.sourceRoot, input.absolutePath));
  const loadedTour = await loadAuthoredTourDocument({
    absoluteTourPath: input.absolutePath,
    context: createTourContext(input.absolutePath)
  });

  return {
    entry: {
      slug: createSlug(sourcePath),
      sourcePath,
      title: loadedTour.tour.title,
      tour: loadedTour.tour
    },
    sourceId: loadedTour.ownedDiagramSourceId
  };
}
