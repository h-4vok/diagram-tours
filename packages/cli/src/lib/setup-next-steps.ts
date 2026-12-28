import { resolve } from "node:path";

import { readDiscoverySummary, type DiscoveryCandidate, type DiscoverySummary } from "@diagram-tour/parser";

import { runInitCommand } from "./init.js";
import { formatPrompt, formatPromptExamples, GREENFIELD_PROMPT } from "./prompt-examples.js";
import type { PromptIo } from "./types.js";

const VISIBLE_CANDIDATES = 5;

type NextStepsContext = {
  cwd: string;
  hasInstructions: boolean;
  interactive: boolean;
  io: PromptIo;
};

type NextAction = {
  prompts: boolean;
  scaffold: boolean;
};

const NEXT_ACTIONS: Partial<Record<string, NextAction>> = {
  "1": { prompts: false, scaffold: false },
  "2": { prompts: false, scaffold: true },
  "3": { prompts: true, scaffold: false },
  "4": { prompts: true, scaffold: true }
};

const NEXT_ACTION_MENU = [
  "",
  "What next?",
  "  1. Nothing else - finish setup.",
  "  2. Scaffold starter tours - writes an editable *.tour.yaml next to the diagrams you pick.",
  "  3. Show AI prompts - prints requests you can paste into your AI assistant.",
  "  4. Both - scaffold, then show the prompts.",
  ""
].join("\n");

export async function runSetupNextSteps(context: NextStepsContext): Promise<void> {
  const summary = await readDiscoverySummary(context.cwd);

  writeDiscoverySummary(context.io, summary);
  await offerNextSteps(context, summary);
  writeMissingInstructions(context);
  writeClosingSteps(context.io);
}

async function offerNextSteps(context: NextStepsContext, summary: DiscoverySummary): Promise<void> {
  if (hasNoDiagrams(summary)) {
    writeGreenfield(context.io);
    return;
  }

  if (context.interactive) {
    await offerNextActions(context, summary.scaffoldableCandidates);
  }
}

function hasNoDiagrams(summary: DiscoverySummary): boolean {
  return summary.standaloneCandidates.length + summary.markdownCandidates.length === 0;
}

async function offerNextActions(context: NextStepsContext, candidates: DiscoveryCandidate[]): Promise<void> {
  if (candidates.length === 0) {
    await offerPrompts(context.io);
    return;
  }

  const action = await readNextAction(context.io);

  if (action.scaffold) {
    await scaffoldSelection(context, candidates.slice(0, VISIBLE_CANDIDATES));
  }

  writePromptsIf(context.io, action.prompts);
}

async function offerPrompts(io: PromptIo): Promise<void> {
  const answer = await io.question("\nShow AI prompts you can paste into your assistant now? [y/N]: ");

  writePromptsIf(io, answer.trim().toLowerCase() === "y");
}

function writePromptsIf(io: PromptIo, wanted: boolean): void {
  if (wanted) {
    io.write(`\n${formatPromptExamples()}`);
  }
}

async function readNextAction(io: PromptIo): Promise<NextAction> {
  io.write(NEXT_ACTION_MENU);

  for (;;) {
    const action = NEXT_ACTIONS[(await io.question("Choose [1-4]: ")).trim()];

    if (action !== undefined) {
      return action;
    }

    io.write("Enter a number between 1 and 4.\n");
  }
}

async function scaffoldSelection(context: NextStepsContext, candidates: DiscoveryCandidate[]): Promise<void> {
  context.io.write("\nDiagrams without a tour:\n");
  candidates.forEach((candidate, index) => context.io.write(`  ${index + 1}. ${candidate.path}\n`));

  for (const candidate of await readSelection(context.io, candidates)) {
    await runInitCommand({ overwrite: false, target: resolve(context.cwd, candidate.path) }, context.io);
    context.io.write(`Preview it: diagram-tours serve ${quotePath(candidate.path)} --open\n`);
  }
}

async function readSelection(io: PromptIo, candidates: DiscoveryCandidate[]): Promise<DiscoveryCandidate[]> {
  for (;;) {
    const answer = await io.question('Pick numbers separated by commas, or "all": ');
    const selection = parseSelection(answer.trim().toLowerCase(), candidates);

    if (selection !== null) {
      return selection;
    }

    io.write(`Enter numbers between 1 and ${candidates.length}, or "all".\n`);
  }
}

function parseSelection(answer: string, candidates: DiscoveryCandidate[]): DiscoveryCandidate[] | null {
  if (answer === "all") {
    return candidates;
  }

  const numbers = [...new Set(answer.split(",").map(Number))];

  return numbers.every((number) => isListed(number, candidates.length))
    ? numbers.map((number) => candidates[number - 1]!)
    : null;
}

function isListed(number: number, total: number): boolean {
  return Number.isInteger(number) && number >= 1 && number <= total;
}

function writeDiscoverySummary(io: PromptIo, summary: DiscoverySummary): void {
  io.write([
    "",
    "What Diagram Tours found in this directory:",
    `  Standalone diagrams (.mmd, .mermaid): ${summary.standaloneCandidates.length}`,
    `  Markdown files with Mermaid: ${summary.markdownCandidates.length}`,
    `  Authored tours (*.tour.yaml): ${summary.authoredTourPaths.length}`,
    ""
  ].join("\n"));
  writeSkipped(io, summary.skippedCandidates);
  writeStartingPoints(io, [...summary.scaffoldableCandidates, ...summary.markdownCandidates]);
}

function writeSkipped(io: PromptIo, paths: string[]): void {
  if (paths.length > 0) {
    io.write(`  No tour steps available yet (for example: undeclared sequence participants, repeated IDs, or an empty or unsupported diagram): ${paths.slice(0, VISIBLE_CANDIDATES).join(", ")}\n`);
  }
}

function writeStartingPoints(io: PromptIo, candidates: DiscoveryCandidate[]): void {
  if (candidates.length === 0) {
    return;
  }

  io.write("\nGood places to start (they open right now, no tour file needed):\n");

  for (const candidate of candidates.slice(0, VISIBLE_CANDIDATES)) {
    io.write(`  - ${candidate.title} (${candidate.type}): diagram-tours serve ${quotePath(candidate.path)} --open\n`);
  }
}

function writeGreenfield(io: PromptIo): void {
  io.write([
    "",
    "No usable Mermaid diagrams yet. Paste this into your AI assistant; it suggests 3 diagrams",
    "worth having before it writes any Mermaid or tour:",
    "",
    formatPrompt(GREENFIELD_PROMPT)
  ].join("\n"));
}

function writeMissingInstructions({ hasInstructions, io }: NextStepsContext): void {
  if (!hasInstructions) {
    io.write("\nThe AI prompts read .diagram-tours/instructions.md: run setup again and install it before pasting them.\n");
  }
}

function writeClosingSteps(io: PromptIo): void {
  io.write([
    "",
    "Next steps:",
    "  diagram-tours prompt-examples      AI prompts, any time",
    "  diagram-tours serve <target>       Preview a diagram, tour, or directory",
    "  diagram-tours init <diagram.mmd>   Write a starter tour by hand",
    "  diagram-tours validate [target]    Check authored tours",
    ""
  ].join("\n"));
}

function quotePath(path: string): string {
  return path.includes(" ") ? `"${path}"` : path;
}
