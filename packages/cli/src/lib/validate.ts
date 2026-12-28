import { resolve } from "node:path";
import { stdout as output } from "node:process";

import { readDiscoverySummary, validateDiscoveredTours } from "@diagram-tour/parser";

import {
  formatCommand,
  formatCount,
  formatFirstTourCommand,
  formatProblems,
  readDisplayPath,
  readFolderLabel,
  readPronoun
} from "./report.js";
import { validateValidationTarget } from "./target.js";
import type { ParsedValidateArgs } from "./types.js";

type Write = (text: string) => void;

export async function runValidateCommand(
  options: ParsedValidateArgs,
  write: Write = writeToStdout
): Promise<number> {
  const target = validateValidationTarget(options.target);
  const { invalid, valid } = await validateDiscoveredTours(target);
  const total = valid.length + invalid.length;

  if (total === 0) {
    throw new Error(await createNoToursMessage(target));
  }

  write(`${formatProblems(invalid)}${formatCount(total, "tour")} checked, ${formatOutcome(readDisplayPath(target), invalid.length)}\n`);

  return Math.min(invalid.length, 1);
}

function formatOutcome(target: string, invalidCount: number): string {
  return invalidCount === 0
    ? `no problems\nNext: ${formatCommand("serve", target, ["--open"])}`
    : `${invalidCount} with errors\nNext: fix ${readPronoun(invalidCount)}, then run ${formatCommand("validate", target)}`;
}

async function createNoToursMessage(directory: string): Promise<string> {
  const { markdownCandidates, scaffoldableCandidates } = await readDiscoverySummary(directory);
  const candidate = [...scaffoldableCandidates, ...markdownCandidates].at(0);
  const next = candidate === undefined
    ? formatFirstTourCommand(directory)
    : formatCommand("init", readDisplayPath(resolve(directory, candidate.path)));

  return `No tours in ${readFolderLabel(directory)} (.tour.yaml).\nNext: ${next}`;
}

function writeToStdout(text: string): void {
  output.write(text);
}
