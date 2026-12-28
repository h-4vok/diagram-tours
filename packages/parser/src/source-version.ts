import { createHash } from "node:crypto";
import { stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import type { ResolvedDiagramTourCollectionEntry } from "@diagram-tour/core";

import { parseDiagramReference } from "./markdown-blocks.js";
import { collectSourcePaths } from "./source-path-discovery.js";

/**
 * Identifies the current contents of a source target without parsing it: the value changes when a source file is
 * saved, added, renamed or removed. `entries` brings in the diagrams that loaded tours read from outside the target.
 */
export async function readSourceVersion(
  sourceTarget: string,
  entries: ResolvedDiagramTourCollectionEntry[]
): Promise<string> {
  const target = resolve(sourceTarget);
  const isFile = (await stat(target)).isFile();
  const sourceRoot = isFile ? dirname(target) : target;
  const paths = new Set([
    ...(isFile ? [target] : await readDirectorySources(target)),
    ...entries.map((entry) => resolveDiagramPath(sourceRoot, entry))
  ]);
  const fingerprints = await Promise.all([...paths].sort().map(readFileFingerprint));

  return createHash("sha256").update(fingerprints.join("\n")).digest("hex");
}

async function readDirectorySources(directory: string): Promise<string[]> {
  const { diagramPaths, tourPaths } = await collectSourcePaths(directory);

  return [...diagramPaths, ...tourPaths];
}

function resolveDiagramPath(sourceRoot: string, entry: ResolvedDiagramTourCollectionEntry): string {
  return resolve(sourceRoot, dirname(entry.sourcePath), parseDiagramReference(entry.tour.diagram.path).path);
}

/** An editor that saves by rename removes the file for a moment, so a missing file is a state, not an error. */
async function readFileFingerprint(path: string): Promise<string> {
  try {
    const { mtimeMs, size } = await stat(path);

    return `${path}|${mtimeMs}|${size}`;
  } catch {
    return `${path}|missing`;
  }
}
