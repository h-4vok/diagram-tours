import { mkdir, writeFile } from "node:fs/promises";
import { dirname, parse, relative, resolve } from "node:path";
import { stdout as output } from "node:process";

import type { ResolvedDiagramTourCollectionEntry } from "@diagram-tour/core";
import { formatCommand, formatProblems, loadTours, readDisplayPath } from "./report.js";
import { readTargetReference, validateInitTarget } from "./target.js";
import type { ParsedInitArgs, PromptIo } from "./types.js";

type InitTargetReference = ReturnType<typeof readTargetReference>;

type MarkdownSelection = {
  diagramPath: string;
  entry: ResolvedDiagramTourCollectionEntry;
  tourPath: string;
};

type WritableFile = {
  path: string;
  /** What to pass to init to create this file again. */
  source: string;
};

export async function runInitCommand(
  options: ParsedInitArgs,
  io: PromptIo = createInitIo()
): Promise<number> {
  const target = readTargetReference(validateInitTarget(options.target));

  if (isEmptyInitTarget(target.path)) {
    await writeEmptyScaffold(target.path, options.overwrite);
    writeCreated(io, [createSiblingDiagramPath(target.path), target.path]);
    return 0;
  }

  const selection = await resolveSourceSelection(target, io);

  await assertWritableFiles([{ path: selection.tourPath, source: readSourceReference(selection) }], options.overwrite);
  await writeScaffoldedTour(selection, selection.tourPath);
  writeCreated(io, [selection.tourPath]);

  return 0;
}

// The tour comes last: it is the file to open next.
function writeCreated(io: PromptIo, paths: string[]): void {
  paths.forEach((path) => io.write(`Created ${readDisplayPath(path)}\n`));
  io.write(`Next: ${formatServeCommand(paths.at(-1)!)}\n`);
}

function formatServeCommand(tourPath: string): string {
  return formatCommand("serve", readDisplayPath(tourPath), ["--open"]);
}

function readSourceReference(selection: MarkdownSelection): string {
  const fragment = readEntryFragment(selection.entry);
  const path = readDisplayPath(selection.diagramPath);

  return fragment === null ? path : `${path}#${fragment}`;
}

function isEmptyInitTarget(target: string): boolean {
  return target.endsWith(".tour.yaml");
}

function createSiblingTourPath(diagramPath: string): string {
  const parsedPath = parse(diagramPath);

  return resolve(parsedPath.dir, `${parsedPath.name}.tour.yaml`);
}

function createSiblingDiagramPath(tourPath: string): string {
  const parsedPath = parse(tourPath);
  const stem = readEmptyScaffoldStem(tourPath);

  return resolve(parsedPath.dir, `${stem}.mmd`);
}

async function assertWritableFiles(files: WritableFile[], overwrite: boolean): Promise<void> {
  const { access } = await import("node:fs/promises");

  for (const file of files) {
    if (await isMissingFile(access, file.path)) {
      continue;
    }

    assertOverwriteEnabled(file, overwrite);
  }
}

async function writeScaffoldedTour(selection: MarkdownSelection, tourPath: string): Promise<void> {
  await mkdir(dirname(tourPath), { recursive: true });
  await writeFile(tourPath, createTourYaml(selection, tourPath), "utf8");
}

async function writeEmptyScaffold(tourPath: string, overwrite: boolean): Promise<void> {
  const diagramPath = createSiblingDiagramPath(tourPath);

  await assertWritableFiles(
    [
      { path: tourPath, source: readDisplayPath(tourPath) },
      { path: diagramPath, source: readDisplayPath(tourPath) }
    ],
    overwrite
  );
  await mkdir(dirname(tourPath), { recursive: true });
  await writeFile(diagramPath, createEmptyMermaidScaffold(), "utf8");
  await writeFile(tourPath, createEmptyTourYaml(tourPath, diagramPath), "utf8");
}

async function resolveSourceSelection(target: InitTargetReference, io: PromptIo): Promise<MarkdownSelection> {
  const { entries, skipped } = await loadTours(target.path);
  const matches = readMatchingEntries(entries, target.fragment);

  if (matches.length === 0) {
    throw new Error(createNoMatchMessage(target, entries, formatProblems(skipped)));
  }

  if (matches.length === 1) {
    return createMarkdownSelection(matches[0]!, target.path);
  }

  return await promptForMarkdownSelection(matches, target.path, io);
}

function readMatchingEntries(
  entries: ResolvedDiagramTourCollectionEntry[],
  fragment: string | null
): ResolvedDiagramTourCollectionEntry[] {
  if (fragment === null) {
    return entries;
  }

  return entries.filter((entry) => readEntryFragment(entry) === fragment);
}

async function promptForMarkdownSelection(
  entries: ResolvedDiagramTourCollectionEntry[],
  absolutePath: string,
  io: PromptIo
): Promise<MarkdownSelection> {
  io.write(`Multiple Mermaid blocks were found in ${readDisplayPath(absolutePath)}.\n`);
  entries.forEach((entry, index) => {
    io.write(`${index + 1}. ${entry.title} -> ${readDisplayPath(readMarkdownTourPath(absolutePath, entry))}\n`);
  });

  for (;;) {
    const answer = await io.question("Select a Mermaid block to scaffold: ").catch(() => {
      throw new Error(createNoAnswerMessage(createMarkdownSelection(entries[0]!, absolutePath)));
    });
    const selection = readPromptSelection(answer, entries.length);

    if (selection !== null) {
      return createMarkdownSelection(entries[selection - 1]!, absolutePath);
    }

    io.write(`Enter a number between 1 and ${entries.length}.\n`);
  }
}

function createNoAnswerMessage(selection: MarkdownSelection): string {
  return [
    "No block was selected, so nothing was created. You can name one in the command.",
    `Next: ${formatCommand("init", readSourceReference(selection))}`
  ].join("\n");
}

function createMarkdownSelection(
  entry: ResolvedDiagramTourCollectionEntry,
  absolutePath: string
): MarkdownSelection {
  return {
    diagramPath: absolutePath,
    entry,
    tourPath: absolutePath.endsWith(".md") ? readMarkdownTourPath(absolutePath, entry) : createSiblingTourPath(absolutePath)
  };
}

function createTourYaml(selection: MarkdownSelection, tourPath: string): string {
  return [
    "version: 1",
    `title: ${JSON.stringify(selection.entry.title)}`,
    `diagram: ${JSON.stringify(readDiagramReference(selection, tourPath))}`,
    "",
    "steps:",
    ...selection.entry.tour.steps.flatMap((step) =>
      createYamlStep(step.focus.map((item) => item.id), step.text.trimEnd())
    )
  ].join("\n");
}

function createYamlStep(focus: string[], text: string): string[] {
  return focus.length === 0
    ? ['  - focus: []', `    text: ${JSON.stringify(text)}`]
    : [
        "  - focus:",
        ...focus.map((item) => `      - ${item}`),
        `    text: ${JSON.stringify(text)}`
      ];
}

function readDiagramReference(selection: MarkdownSelection, tourPath: string): string {
  const relativeSource = relative(dirname(tourPath), selection.diagramPath).replaceAll("\\", "/");
  const fragment = readEntryFragment(selection.entry);
  const reference = fragment === null ? relativeSource : `${relativeSource}#${fragment}`;

  return `./${reference}`;
}

function createEmptyTourYaml(tourPath: string, diagramPath: string): string {
  const title = readTitleFromStem(readEmptyScaffoldStem(tourPath));

  return [
    "version: 1",
    `title: ${JSON.stringify(title)}`,
    `diagram: ${JSON.stringify(readRelativeReference(diagramPath, tourPath))}`,
    "",
    "steps:",
    "  - focus: []",
    `    text: ${JSON.stringify(`Overview of ${title}. Replace this step with your own tour introduction.`)}`,
    "  - focus:",
    "      - start",
    `    text: ${JSON.stringify("Explain how {{start}} begins the flow and what readers should notice first.")}`
  ].join("\n");
}

function createEmptyMermaidScaffold(): string {
  return [
    "flowchart TD",
    "  start[Start] --> review[Review details]",
    "  review --> done[Done]"
  ].join("\n");
}

function readRelativeReference(targetPath: string, fromPath: string): string {
  return `./${relative(dirname(fromPath), targetPath).replaceAll("\\", "/")}`;
}

function readTitleFromStem(stem: string): string {
  return stem
    .split("-")
    .filter((part) => part.length > 0)
    .map((part) => `${part[0]!.toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function readEmptyScaffoldStem(tourPath: string): string {
  return parse(tourPath).base.slice(0, -".tour.yaml".length);
}

function readMarkdownTourPath(
  absolutePath: string,
  entry: ResolvedDiagramTourCollectionEntry
): string {
  const parsedPath = parse(absolutePath);
  const fragment = readEntryFragment(entry);
  const stem = fragment === null ? parsedPath.name : `${parsedPath.name}-${fragment}`;

  return resolve(parsedPath.dir, `${stem}.tour.yaml`);
}

function readEntryFragment(entry: ResolvedDiagramTourCollectionEntry): string | null {
  if (typeof entry.sourcePath !== "string") {
    return null;
  }

  const hashIndex = entry.sourcePath.indexOf("#");

  return hashIndex === -1 ? null : entry.sourcePath.slice(hashIndex + 1);
}

function createNoMatchMessage(
  target: InitTargetReference,
  entries: ResolvedDiagramTourCollectionEntry[],
  problems: string
): string {
  const entry = entries.at(0);

  return entry === undefined
    ? `${problems}Nothing was created.`
    : [
        `${readDisplayPath(target.path)} has no Mermaid diagram called "${target.fragment}".`,
        `Next: ${formatCommand("init", readSourceReference(createMarkdownSelection(entry, target.path)))}`
      ].join("\n");
}

async function isMissingFile(
  access: (path: string) => Promise<void>,
  path: string
): Promise<boolean> {
  try {
    await access(path);
    return false;
  } catch {
    return true;
  }
}

function assertOverwriteEnabled(file: WritableFile, overwrite: boolean): void {
  if (!overwrite) {
    throw new Error([
      `${readDisplayPath(file.path)} already exists.`,
      `Next: ${formatExistingFileCommand(file.path)}`,
      `To replace it: ${formatCommand("init", file.source, ["--overwrite"])}`
    ].join("\n"));
  }
}

function formatExistingFileCommand(path: string): string {
  return isEmptyInitTarget(path) ? formatServeCommand(path) : formatCommand("init", readDisplayPath(path));
}

function readPromptSelection(answer: string, total: number): number | null {
  const selection = Number(answer.trim());

  if (!Number.isInteger(selection)) {
    return null;
  }

  return isSelectionInRange(selection, total) ? selection : null;
}

function isSelectionInRange(selection: number, total: number): boolean {
  return selection >= 1 && selection <= total;
}

function createInitIo(): PromptIo {
  return {
    async question() {
      throw new Error("No interactive input.");
    },
    write(text: string) {
      output.write(text);
    }
  };
}
