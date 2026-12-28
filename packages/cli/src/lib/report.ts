import { relative, resolve } from "node:path";

import type { ResolvedDiagramTourCollection, SkippedResolvedDiagramTour, TourDiagnostic } from "@diagram-tour/core";
import { loadResolvedTourCollection } from "@diagram-tour/parser";

const SAFE_ARGUMENT = /^[\p{L}\p{N}_./][\p{L}\p{N}_./:#~+=-]*$/u;
const SHELL_ACTIVE = /[$`!"]/u;

export function readDisplayPath(path: string): string {
  return relative(process.cwd(), path).replaceAll("\\", "/") || ".";
}

/** A command the reader can paste. The current directory is the default target, so it is left out. */
export function formatCommand(command: string, target: string, flags: string[] = []): string {
  const targets = target === "." ? [] : [quoteArgument(target)];

  return ["diagram-tours", command, ...targets, ...flags].join(" ");
}

// shortcut: a path with both an apostrophe and $, ` or ! is quoted for POSIX shells only, add PowerShell quoting if it comes up.
export function quoteArgument(value: string): string {
  // A leading dash would read as a flag.
  const argument = value.replace(/^-/u, "./-");

  if (SAFE_ARGUMENT.test(argument)) {
    return argument;
  }

  return SHELL_ACTIVE.test(argument) ? `'${argument.replaceAll("'", "'\\''")}'` : `"${argument}"`;
}

export function formatCount(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function readPronoun(count: number): string {
  return count === 1 ? "it" : "them";
}

export function formatProblems(skipped: SkippedResolvedDiagramTour[]): string {
  return skipped
    .flatMap((tour) => tour.diagnostics.map((diagnostic) =>
      `✗ ${readLocation(tour, diagnostic)}\n${stripControls(diagnostic.message).replace(/^/gmu, "  ")}\n`
    ))
    .join("");
}

/** One line per tour: where its first problem is, and what it is. */
export function formatProblemLines(skipped: SkippedResolvedDiagramTour[]): string[] {
  return skipped.map((tour) => {
    const [first, ...others] = tour.diagnostics;
    const more = others.length === 0 ? "" : ` (and ${others.length} more)`;

    return `${readLocation(tour, first!)} ${stripControls(first!.message).split("\n")[0]!}${more}`;
  });
}

export async function loadTours(target: string): Promise<ResolvedDiagramTourCollection> {
  const collection = await loadResolvedTourCollection(target, { allowEmpty: true });

  if (collection.entries.length + collection.skipped.length === 0) {
    throw new Error([
      `No diagrams in ${readFolderLabel(target)} (.mmd, .mermaid, .md).`,
      `Next: ${formatFirstTourCommand(target)}`
    ].join("\n"));
  }

  return collection;
}

export function formatFirstTourCommand(directory: string): string {
  return formatCommand("init", readDisplayPath(resolve(directory, "first.tour.yaml")));
}

export function readFolderLabel(directory: string): string {
  const path = readDisplayPath(directory);

  return path === "." ? "this folder" : path;
}

/** Errors that escape a command may carry absolute paths under the current directory. */
export function formatCliError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const directory = process.cwd();

  return stripControls(message)
    .replaceAll(`${directory.replaceAll("\\", "/")}/`, "")
    .replaceAll(`${directory}\\`, "")
    .replace(/^Tour "(.+?)": /u, "✗ $1\n  ");
}

/** Names and ids come from files, so they could carry terminal escape sequences. */
function stripControls(text: string): string {
  return text.replace(/(?!\n)\p{Cc}/gu, "");
}

function readLocation(tour: SkippedResolvedDiagramTour, { location }: TourDiagnostic): string {
  const path = stripControls(readDisplayPath(tour.sourceId));

  return location === null ? path : `${path}:${location.line}:${location.column}`;
}
