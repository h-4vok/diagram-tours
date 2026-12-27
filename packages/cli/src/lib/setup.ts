import { access, mkdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";

import { runSetupNextSteps } from "./setup-next-steps.js";
import type { ParsedSetupArgs, PromptIo } from "./types.js";

const DEFAULT_AGENT_PATH = ".codex/agents/diagram-tours-author.toml";
const INSTRUCTIONS_PATH = ".diagram-tours/instructions.md";

type ResolvedSetupPaths = {
  agentPath: string | null;
  instructionsPath: string | null;
};

type SetupSelection = ParsedSetupArgs & {
  instructions: boolean;
};

export async function runSetupCommand(
  options: ParsedSetupArgs,
  io: PromptIo,
  cwd = process.cwd()
): Promise<number> {
  const resolvedOptions = await readSetupOptions(options, io);
  const resolvedPaths = resolveSetupPaths(resolvedOptions, cwd);
  const approvedOverwrites = await readApprovedOverwrites({
    cwd,
    interactive: options.agent === "prompt" && !options.overwrite,
    io,
    paths: resolvedPaths
  });

  await assertWritableTargets(resolvedPaths, options.overwrite, approvedOverwrites);
  await writeSetupFiles(resolvedPaths);
  writeSetupSummary(io, resolvedPaths, cwd);
  const hasInstructions = await pathExists(resolve(cwd, INSTRUCTIONS_PATH));
  await runSetupNextSteps({ cwd, hasInstructions, interactive: options.agent === "prompt", io });

  return 0;
}

async function readSetupOptions(options: ParsedSetupArgs, io: PromptIo): Promise<SetupSelection> {
  return options.agent === "prompt" ? await promptForSetupOptions(io) : { ...options, instructions: true };
}

async function promptForSetupOptions(io: PromptIo): Promise<SetupSelection> {
  io.write(SETUP_INTRO);
  const instructions = isAffirmative(await io.question(`Install ${INSTRUCTIONS_PATH}? [y/N]: `));

  io.write(AGENT_INTRO);
  const installAgent = isAffirmative(await io.question("Install the optional Codex agent file? [y/N]: "));

  return { ...(await readAgentSelection(io, installAgent)), instructions };
}

async function readAgentSelection(io: PromptIo, installAgent: boolean): Promise<ParsedSetupArgs> {
  if (!installAgent) {
    return { agent: "none", agentPath: null, overwrite: false };
  }

  io.write(`1. ${DEFAULT_AGENT_PATH}\n2. Custom path\n`);
  const choice = await io.question("Choose agent location [1/2]: ");

  return choice.trim() === "2" ? readCustomAgentOption(io) : readDefaultAgentOption(choice);
}

function readDefaultAgentOption(choice: string): ParsedSetupArgs {
  if (choice.trim() !== "1") {
    throw new Error("Expected setup agent location selection to be 1 or 2.");
  }

  return {
    agent: "default",
    agentPath: null,
    overwrite: false
  };
}

async function readCustomAgentOption(io: PromptIo): Promise<ParsedSetupArgs> {
  const customPath = await io.question("Enter the custom agent definition path: ");

  if (customPath.trim().length === 0) {
    throw new Error("Expected a non-empty custom agent definition path.");
  }

  return {
    agent: "default",
    agentPath: customPath.trim(),
    overwrite: false
  };
}

function resolveSetupPaths(options: SetupSelection, cwd: string): ResolvedSetupPaths {
  return {
    agentPath: readResolvedAgentPath(options, cwd),
    instructionsPath: options.instructions ? resolve(cwd, INSTRUCTIONS_PATH) : null
  };
}

function readResolvedAgentPath(options: ParsedSetupArgs, cwd: string): string | null {
  if (options.agent === "none") {
    return null;
  }

  return resolve(cwd, options.agentPath ?? DEFAULT_AGENT_PATH);
}

async function readApprovedOverwrites(input: {
  cwd: string;
  interactive: boolean;
  io: PromptIo;
  paths: ResolvedSetupPaths;
}): Promise<Set<string>> {
  if (!input.interactive) {
    return new Set<string>();
  }

  return await promptForApprovedOverwrites(input);
}

async function promptForApprovedOverwrites(input: {
  cwd: string;
  io: PromptIo;
  paths: ResolvedSetupPaths;
}): Promise<Set<string>> {
  const approvedTargets = new Set<string>();

  for (const target of readSelectedTargets(input.paths)) {
    await maybeApproveOverwrite({ approvedTargets, cwd: input.cwd, io: input.io, target });
  }

  return approvedTargets;
}

function readSelectedTargets(paths: ResolvedSetupPaths): string[] {
  return [paths.instructionsPath, paths.agentPath].filter((target) => target !== null);
}

async function maybeApproveOverwrite(input: {
  approvedTargets: Set<string>;
  cwd: string;
  io: PromptIo;
  target: string;
}): Promise<void> {
  if (!(await pathExists(input.target))) {
    return;
  }

  if (!isAffirmative(await input.io.question(overwritePrompt(input.target, input.cwd)))) {
    throw new Error(`Setup cancelled because overwrite was declined for ${input.target}`);
  }

  input.approvedTargets.add(input.target);
}

async function assertWritableTargets(
  paths: ResolvedSetupPaths,
  overwrite: boolean,
  approvedTargets: Set<string>
): Promise<void> {
  for (const target of readSelectedTargets(paths)) {
    await assertWritableTarget(target, overwrite, approvedTargets);
  }
}

async function assertWritableTarget(
  target: string,
  overwrite: boolean,
  approvedTargets: Set<string>
): Promise<void> {
  if ((await pathExists(target)) && !canOverwriteTarget(target, overwrite, approvedTargets)) {
    throw new Error(`Refusing to overwrite existing file without --overwrite: ${target}`);
  }
}

function canOverwriteTarget(
  target: string,
  overwrite: boolean,
  approvedTargets: Set<string>
): boolean {
  return overwrite || approvedTargets.has(target);
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

async function writeSetupFiles(paths: ResolvedSetupPaths): Promise<void> {
  if (paths.instructionsPath !== null) {
    await writeTextFile(paths.instructionsPath, createInstructionsContent());
  }

  if (paths.agentPath !== null) {
    await writeTextFile(paths.agentPath, createAgentDefinitionContent());
  }
}

async function writeTextFile(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf8");
}

function createInstructionsContent(): string {
  return INSTRUCTIONS_CONTENT.join("\n");
}

function createAgentDefinitionContent(): string {
  return [
    'name = "Diagram Tours Author"',
    'description = "Author and maintain Diagram Tours content in this repository."',
    'model = "gpt-5.4-mini"',
    'sandbox_mode = "workspace-write"',
    "",
    'developer_instructions = """',
    'Read `.diagram-tours/instructions.md` before creating or editing any `*.tour.yaml` file.',
    "That file is the repository contract for every assistant; this agent is an optional Codex shortcut to it.",
    "",
    "Prefer these commands:",
    "- `diagram-tours init <diagram.mmd>` for starter authored tours",
    "- `diagram-tours validate [target]` before handoff",
    "- `diagram-tours serve [target]` to preview runtime behavior",
    '"""'
  ].join("\n");
}

function writeSetupSummary(io: PromptIo, paths: ResolvedSetupPaths, cwd: string): void {
  if (paths.instructionsPath !== null) {
    io.write(`Created ${readRelativePath(paths.instructionsPath, cwd)} - ask your AI assistant to read it first.\n`);
  }

  if (paths.agentPath !== null) {
    io.write(`Created ${readRelativePath(paths.agentPath, cwd)} - Codex agent that points at those instructions.\n`);
  }
}

function readRelativePath(path: string, cwd: string): string {
  return relative(cwd, path).replaceAll("\\", "/");
}

function overwritePrompt(path: string, cwd: string): string {
  return `Overwrite existing ${readRelativePath(path, cwd)}? [y/N]: `;
}

function isAffirmative(input: string): boolean {
  return input.trim().toLowerCase() === "y";
}

const SETUP_INTRO = [
  "Diagram Tours turns Mermaid diagrams (.mmd, .mermaid, or Markdown fences) into guided walkthroughs.",
  "Setup can save context in this repository, then shows what you already have. Nothing is uploaded.",
  "",
  `${INSTRUCTIONS_PATH}: how to find, preview, and write tours here, for any AI assistant or person.`,
  ""
].join("\n");

const AGENT_INTRO = "\nCodex users only: an agent definition that points Codex at those instructions.\n";

const INSTRUCTIONS_CONTENT = [
  "# Diagram Tours Instructions",
  "",
  "This repository uses `diagram-tours`: guided walkthroughs over Mermaid diagrams, written as `*.tour.yaml` files.",
  "AI assistants: read this file before suggesting, writing, or editing diagrams or tours. People can use it too.",
  "",
  "## Finding Diagrams",
  "",
  "- Treat valid Mermaid in `.mmd` and `.mermaid` files, and in fenced `mermaid` blocks in `.md` files, as candidates.",
  "- When a task touches a system that one of them explains, you may suggest a tour.",
  "- Suggest at most 3 useful candidates and let the user choose. Do not write tours for every diagram.",
  "",
  "## Previewing",
  "",
  "- Preview a diagram, tour, or directory with `diagram-tours serve <target> --open`. No tour file is required.",
  "- `serve` keeps running: start it in the background, share the printed URL, and stop it when you are done.",
  "",
  "## File Placement",
  "",
  "- Keep tours next to the Mermaid source they explain.",
  "- Use a sibling `name.tour.yaml` file for a Mermaid source such as `name.mmd`.",
  "- For a Markdown file with several blocks, pick one with a fragment: `diagram: ./notes.md#details`.",
  "",
  "## Authoring Contract",
  "",
  "- Version 1 tours use `version`, `title`, `diagram`, and `steps`.",
  "- Each step must include `focus` and `text`.",
  "- `focus` contains Mermaid element IDs such as flowchart node IDs or sequence participant/message IDs.",
  "- Step text may interpolate Mermaid labels with `{{element_id}}`.",
  "",
  "## Quality Limits",
  "",
  "- Start with 4-8 steps. Add more only when the user asks.",
  "- One idea per step, at most two short sentences (about 40 words).",
  "- No filler, no node-by-node restating, no invented behavior. Ask when the diagram is unclear.",
  "- Keep steps linear and readable. Use `focus: []` for overview or reset steps.",
  "",
  "## Mermaid ID Guidance",
  "",
  "- Prefer specific, stable Mermaid IDs that describe the role of the element.",
  "- Avoid generic IDs such as `A`, `B`, or `C` when authoring or revising diagrams.",
  "- If a source diagram uses fragile IDs, prefer updating the diagram to stable names before authoring a tour.",
  "",
  "Example diagram:",
  "",
  "```mermaid",
  "flowchart LR",
  "  client[Client] --> api_gateway[API Gateway]",
  "  api_gateway --> validation_service[Validation Service]",
  "  validation_service --> payment_service[Payment Service]",
  "```",
  "",
  "Example starter tour:",
  "",
  "```yaml",
  "version: 1",
  "title: Payment Flow",
  "diagram: ./payment-flow.mmd",
  "",
  "steps:",
  "  - focus:",
  "      - api_gateway",
  "    text: >",
  "      The {{api_gateway}} is the public entry point.",
  "```",
  "",
  "## Local Workflow",
  "",
  "You can write tours by hand; an AI assistant is optional.",
  "",
  "- Create a starter tour with `diagram-tours init <diagram.mmd>`, then edit its steps.",
  "- Validate one file or a directory tree with `diagram-tours validate [target]` before handing off.",
  "- Print ready-to-paste AI requests with `diagram-tours prompt-examples`."
];
