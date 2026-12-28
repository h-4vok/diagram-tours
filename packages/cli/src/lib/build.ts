import { existsSync } from "node:fs";
import { cp, copyFile, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { spawn } from "node:child_process";
import {
  summarizeCollection,
  summarizeTour,
  type ResolvedDiagramTourCollection,
  type ResolvedDiagramTourCollectionEntry
} from "@diagram-tour/core";
import { createMetadataTags, fillPageMetadata } from "./build-metadata.js";
import type { BrowserOpener } from "./browser.js";
import {
  formatCommand,
  formatCount,
  formatProblemLines,
  formatProblems,
  loadTours,
  quoteArgument,
  readDisplayPath,
  readPronoun
} from "./report.js";
import type { ParsedBuildArgs } from "./types.js";
import { validateTargetPath } from "./target.js";

export interface StaticTourPayload { version: 1; collection: ResolvedDiagramTourCollection }

type SkippedTours = ResolvedDiagramTourCollection["skipped"];

function workspaceRoot(): string { return resolve(import.meta.dirname, "../../../../"); }
const require = createRequire(import.meta.url);

export async function runBuildCommand(options: ParsedBuildArgs, opener: BrowserOpener): Promise<number> {
  const target = validateTargetPath(options.target);
  const out = resolve(options.out);
  assertOutputAvailable(out, options);
  const collection = await loadTours(target);
  assertBuildCanContinue(collection.skipped, options);
  writeProgress(collection, options.logLevel);
  await buildStaticOutput({ collection, out, overwrite: options.overwrite, target });
  process.stdout.write(await formatBuildSummary(out, collection));
  if (options.browser === "always") { await opener.open(`file://${resolve(out, "index.html")}`); }
  return 0;
}

function assertOutputAvailable(out: string, options: ParsedBuildArgs): void {
  if (existsSync(out) && !options.overwrite) {
    throw new Error([
      `${readDisplayPath(out)} already exists. Nothing was built.`,
      `Next: choose another folder with --out, or replace this one: ${formatBuildCommand({ ...options, overwrite: true })}`
    ].join("\n"));
  }
}

function assertBuildCanContinue(skipped: SkippedTours, options: ParsedBuildArgs): void {
  if (options.continueOnError || skipped.length === 0) {
    return;
  }

  const pronoun = readPronoun(skipped.length);

  throw new Error([
    ...formatProblemLines(skipped).map((line) => `✗ ${line}`),
    "Nothing was built.",
    `Next: fix ${pronoun}, or skip ${pronoun}: ${formatBuildCommand({ ...options, continueOnError: true })}`
  ].join("\n"));
}

// Repeats the flags in use, so the suggested command gives the same build.
function formatBuildCommand(options: ParsedBuildArgs): string {
  const flags: Array<[boolean, string]> = [
    [options.out !== "dist", `--out ${quoteArgument(readDisplayPath(resolve(options.out)))}`],
    [options.overwrite, "--overwrite"],
    [options.continueOnError, "--continue"],
    [options.logLevel !== "normal", `--${options.logLevel}`],
    [options.browser === "always", "--open"]
  ];

  return formatCommand(
    "build",
    readDisplayPath(resolve(options.target)),
    flags.filter(([isUsed]) => isUsed).map(([, flag]) => flag)
  );
}

function writeProgress({ entries, skipped }: ResolvedDiagramTourCollection, logLevel: ParsedBuildArgs["logLevel"]): void {
  if (logLevel !== "quiet") {
    process.stderr.write(formatSkippedTours(skipped, logLevel));
    process.stdout.write(`Building ${formatCount(entries.length, "tour")}...\n`);
  }
}

function formatSkippedTours(skipped: SkippedTours, logLevel: ParsedBuildArgs["logLevel"]): string {
  return logLevel === "verbose"
    ? formatProblems(skipped)
    : formatProblemLines(skipped).map((line) => `Skipped ${line}\n`).join("");
}

async function formatBuildSummary(out: string, { entries, skipped }: ResolvedDiagramTourCollection): Promise<string> {
  const path = readDisplayPath(out);
  const omitted = skipped.length === 0 ? "" : `${skipped.length} skipped, `;

  return [
    `Built ${path}/: ${formatCount(entries.length, "tour")}, ${omitted}${await readDirectorySize(out)}`,
    `Next: open ${path}/index.html or upload the folder`,
    ""
  ].join("\n");
}

async function readDirectorySize(directory: string): Promise<string> {
  const paths = await readdir(directory, { recursive: true });
  const stats = await Promise.all(paths.map((path) => stat(resolve(directory, path))));
  const bytes = stats.filter((item) => item.isFile()).reduce((total, item) => total + item.size, 0);

  return `${Math.ceil(bytes / 1_000_000)} MB`;
}

async function buildStaticOutput(input: {
  collection: ResolvedDiagramTourCollection;
  out: string;
  overwrite: boolean;
  target: string;
}): Promise<void> {
  await mkdir(dirname(input.out), { recursive: true });
  let stagingDir: string | null = null;
  let payloadDir: string | null = null;
  try {
    stagingDir = await mkdtemp(resolve(dirname(input.out), ".diagram-tours-static-"));
    payloadDir = await mkdtemp(resolve(tmpdir(), "diagram-tours-payload-"));
    const payload = resolve(payloadDir, "tours-data.json");
    await writeFile(payload, `${JSON.stringify({ version: 1, collection: input.collection })}\n`, "utf8");
    await runStaticPlayerBuild(stagingDir, input.target, payload);
    await copyFile(payload, resolve(stagingDir, "tours-data.json"));
    await materializeTourRoutes(stagingDir, input.collection);
    await publishOutput(stagingDir, input.out, input.overwrite);
    stagingDir = null;
  } finally {
    if (stagingDir !== null) {
      await rm(stagingDir, { recursive: true, force: true });
    }
    if (payloadDir !== null) {
      await rm(payloadDir, { recursive: true, force: true });
    }
  }
}

async function materializeTourRoutes(out: string, collection: ResolvedDiagramTourCollection): Promise<void> {
  const indexPath = resolve(out, "index.html");
  const html = await readFile(indexPath, "utf8");
  const serialized = JSON.stringify({ version: 1, collection }).replaceAll("<", "\\u003c");
  const payloadScript = `<script>globalThis.__DIAGRAM_TOUR_DATA__=${serialized};</script>`;
  const page = fillPageMetadata(html, summarizeCollection(collection.entries));
  await writeFile(indexPath, addStaticPayload(page, payloadScript), "utf8");
  for (const entry of collection.entries) {
    const routeDir = resolve(out, entry.slug);
    await mkdir(routeDir, { recursive: true });
    await writeFile(resolve(routeDir, "index.html"), createRouteRedirect(entry), "utf8");
  }
}

function addStaticPayload(html: string, payloadScript: string): string {
  return html
    .replace("</head>", () => `${payloadScript}</head>`)
    .replace(/(?:\.\.\/|\.\/|\/)_app\//g, "./_app/");
}

// The player routes by hash, so /<slug>/?step=N forwards to the root page. Relative URLs keep subpaths working.
export function createRouteRedirect(entry: ResolvedDiagramTourCollectionEntry): string {
  const depth = entry.slug.split("/").length;
  const hash = JSON.stringify(`#/${entry.slug}`).replaceAll("<", "\\u003c");

  return [
    "<!doctype html>",
    '<meta charset="utf-8">',
    createMetadataTags(summarizeTour(entry.tour)),
    "<script>",
    `var up = /\\/(index\\.html)?$/.test(location.pathname) ? ${depth} : ${depth - 1};`,
    'var page = location.protocol === "file:" ? "index.html" : "";',
    `location.replace(("../".repeat(up) || "./") + page + ${hash} + location.search);`,
    "</script>",
    ""
  ].join("\n");
}

async function publishOutput(stagingDir: string, out: string, overwrite: boolean): Promise<void> {
  if (canPublishDirectly(out, overwrite)) {
    await rename(stagingDir, out);

    return;
  }

  const backupPath = await createBackupPath(out);
  await rename(out, backupPath);
  try {
    await rename(stagingDir, out);
  } catch (error) {
    await restoreOutput(backupPath, out);
    throw error;
  }
  await rm(backupPath, { recursive: true, force: true });
}

function canPublishDirectly(out: string, overwrite: boolean): boolean {
  return !overwrite || !existsSync(out);
}

async function createBackupPath(out: string): Promise<string> {
  const backupPath = await mkdtemp(resolve(dirname(out), ".diagram-tours-backup-"));
  await rm(backupPath, { recursive: true, force: true });

  return backupPath;
}

async function restoreOutput(backupPath: string, out: string): Promise<void> {
  if (existsSync(out)) {
    await rm(out, { recursive: true, force: true });
  }
  await rename(backupPath, out);
}

async function runStaticPlayerBuild(out: string, target: string, payload: string): Promise<void> {
  const sourceRoot = resolve(workspaceRoot(), "packages/web-player");
  if (!existsSync(resolve(sourceRoot, "svelte.config.js"))) {
    const packageRoot = dirname(require.resolve("@diagram-tour/web-player/package.json"));
    await cp(resolve(packageRoot, "build-static"), out, { recursive: true, force: true });
    return;
  }
  await new Promise<void>((resolveBuild, rejectBuild) => {
    const log: Buffer[] = [];
    const child = spawn("bun run build:static", {
      cwd: sourceRoot,
      env: { ...process.env, DIAGRAM_TOUR_STATIC_OUT: out, DIAGRAM_TOUR_STATIC_DATA: payload, DIAGRAM_TOUR_SOURCE_TARGET: target, PUBLIC_DIAGRAM_TOUR_STATIC: "true" },
      stdio: ["ignore", "pipe", "pipe"],
      shell: true
    });
    child.stdout.on("data", (chunk: Buffer) => { log.push(chunk); });
    child.stderr.on("data", (chunk: Buffer) => { log.push(chunk); });
    child.once("error", rejectBuild);
    child.once("close", (code) => {
      if (code === 0) { resolveBuild(); return; }
      rejectBuild(new Error(`${Buffer.concat(log).toString()}\nStatic player build failed (${code}). Nothing was built.`));
    });
  });
}
