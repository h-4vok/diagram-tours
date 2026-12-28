import { existsSync } from "node:fs";

import { HELP_TOPICS } from "./help.js";
import type {
  BrowserPreference,
  HelpTopic,
  ParsedCliArgs,
  ParsedBuildArgs,
  ParsedInitArgs,
  ParsedSetupArgs,
  ParsedStartupArgs,
  ParsedValidateArgs
} from "./types.js";

const DEFAULT_HOST = "127.0.0.1";
const HELP_COMMAND = "help";
const SERVE_COMMAND = "serve";
const INIT_COMMAND = "init";
const SETUP_COMMAND = "setup";
const VALIDATE_COMMAND = "validate";
const BUILD_COMMAND = "build";
const PROMPT_EXAMPLES_COMMAND = "prompt-examples";

// eslint-disable-next-line complexity
export function parseCliArgs(input: string[]): ParsedCliArgs {
  const first = input[0] ?? HELP_COMMAND;
  switch (first) {
    case HELP_COMMAND:
    case "?":
    case "--help":
    case "-h": return parseHelpArgs(input.slice(1));
    case "--version":
    case "-v": return { command: "version" };
    case PROMPT_EXAMPLES_COMMAND: return parsePromptExamplesArgs(input.slice(1));
    case SERVE_COMMAND:
    case BUILD_COMMAND:
    case INIT_COMMAND:
    case SETUP_COMMAND:
    case VALIDATE_COMMAND: return parseSubcommandArgs(first, input.slice(1));
    default: return parseImplicitServeArgs(first, input);
  }
}

function parseImplicitServeArgs(first: string, input: string[]): ParsedCliArgs {
  if (!existsSync(first)) {
    throw new Error(`"${first}" is not a command or an existing path.\nNext: diagram-tours --help`);
  }

  return parseSubcommandArgs(SERVE_COMMAND, input);
}

function isHelpFlag(value: string): boolean {
  return value === "--help" || value === "-h";
}

function parsePromptExamplesArgs(input: string[]): ParsedCliArgs {
  if (input.some(isHelpFlag)) {
    return { command: "help", topic: PROMPT_EXAMPLES_COMMAND };
  }

  if (input.length > 0) {
    throw new Error("Expected prompt-examples to receive no arguments.");
  }

  return { command: PROMPT_EXAMPLES_COMMAND };
}

type ParsedStartupOrVersionArgs =
  | Extract<ParsedCliArgs, { command: "serve" }>
  | Extract<ParsedCliArgs, { command: "version" }>;

function parseStartupArgs(input: string[]): ParsedStartupOrVersionArgs {
  const state = createInitialState();

  for (let index = 0; index < input.length; index += 1) {
    const value = input[index];

    if (value.startsWith("-")) {
      index = readFlag(input, index, state);

      continue;
    }

    assignPositional(state, value);
  }

  return readStartupCommand(state);
}

function readStartupCommand(state: ReturnType<typeof createInitialState>): ParsedStartupOrVersionArgs {
  return state.mode === "version"
    ? { command: "version" }
    : {
        command: "serve",
        options: finalizeState(state)
      };
}

function createInitialState() {
  return {
    browser: "prompt" as BrowserPreference,
    host: DEFAULT_HOST,
    mode: "direct" as ParsedStartupArgs["mode"] | "version",
    port: null as number | null,
    target: null as string | null,
    targets: [] as string[]
  };
}

// eslint-disable-next-line complexity
function parseSubcommandArgs(
  command: "serve" | "build" | "init" | "setup" | "validate",
  input: string[]
): ParsedCliArgs {
  if (input.some(isHelpFlag)) {
    return { command: "help", topic: command };
  }
  switch (command) {
    case SERVE_COMMAND: return parseServeCommand(input);
    case BUILD_COMMAND: return { command, options: parseBuildArgs(input) };
    case SETUP_COMMAND: return { command, options: parseSetupArgs(input) };
    case VALIDATE_COMMAND: return { command, options: parseValidateArgs(input) };
    case INIT_COMMAND: return { command, options: parseInitArgs(input) };
  }
}

function parseBuildArgs(input: string[]): ParsedBuildArgs {
  const state = createBuildParseState();
  for (let index = 0; index < input.length; index += 1) {
    index = readBuildArgument(input, index, state);
  }
  return state.options;
}

function createBuildParseState() {
  return {
    hasBrowserFlag: false,
    hasTarget: false,
    options: {
      browser: "never" as ParsedBuildArgs["browser"],
      continueOnError: false,
      logLevel: "normal" as ParsedBuildArgs["logLevel"],
      out: "dist",
      overwrite: false,
      target: "."
    }
  };
}

type BuildParseState = ReturnType<typeof createBuildParseState>;
type BuildArgumentHandler = (input: string[], index: number, state: BuildParseState) => number;

const BUILD_FLAG_HANDLERS: Partial<Record<string, BuildArgumentHandler>> = {
  "--overwrite": (_input, index, state) => { state.options.overwrite = true; return index; },
  "--continue": (_input, index, state) => { state.options.continueOnError = true; return index; },
  "--continue-on-error": (_input, index, state) => { state.options.continueOnError = true; return index; },
  "--quiet": (_input, index, state) => { state.options.logLevel = readBuildLogLevel("--quiet", state.options.logLevel); return index; },
  "--verbose": (_input, index, state) => { state.options.logLevel = readBuildLogLevel("--verbose", state.options.logLevel); return index; },
  "--open": (_input, index, state) => { state.options.browser = readBuildBrowser("--open", state); return index; },
  "--no-open": (_input, index, state) => { state.options.browser = readBuildBrowser("--no-open", state); return index; },
  "--out": (input, index, state) => { state.options.out = readFlagValue("--out", input[index + 1]); return index + 1; }
};

function readBuildArgument(
  input: string[],
  index: number,
  state: ReturnType<typeof createBuildParseState>
): number {
  const value = input[index];
  const handler = BUILD_FLAG_HANDLERS[value];
  return handler === undefined ? readBuildTarget(value, index, state) : handler(input, index, state);
}

function readBuildTarget(value: string, index: number, state: BuildParseState): number {
  if (value.startsWith("-")) { throw new Error(`Unknown flag "${value}" for build.`); }
  if (state.hasTarget) { throw new Error("Only one target path may be provided."); }
  state.options.target = value;
  state.hasTarget = true;
  return index;
}

function readBuildLogLevel(
  value: string,
  current: ParsedBuildArgs["logLevel"]
): ParsedBuildArgs["logLevel"] {
  const next = value.slice(2) as ParsedBuildArgs["logLevel"];
  if (hasConflictingLogLevel(current, next)) { throw new Error("Choose either --quiet or --verbose."); }
  return next;
}

function hasConflictingLogLevel(
  current: ParsedBuildArgs["logLevel"],
  next: ParsedBuildArgs["logLevel"]
): boolean {
  return current !== "normal" && current !== next;
}

function readBuildBrowser(
  value: string,
  state: ReturnType<typeof createBuildParseState>
): ParsedBuildArgs["browser"] {
  const next = value === "--open" ? "always" : "never";
  if (hasConflictingBrowser(state, next)) { throw new Error("Choose either --open or --no-open."); }
  state.hasBrowserFlag = true;
  return next;
}

function hasConflictingBrowser(
  state: BuildParseState,
  next: ParsedBuildArgs["browser"]
): boolean {
  return state.hasBrowserFlag && state.options.browser !== next;
}

function parseServeCommand(input: string[]): ParsedCliArgs {
  const parsed = parseStartupArgs(input);
  return parsed.command === "version" ? parsed : { command: "serve", options: parseServeArgs(parsed.options) };
}

function parseHelpArgs(input: string[]): Extract<ParsedCliArgs, { command: "help" }> {
  const topic = input.filter((value) => value !== HELP_COMMAND && !isHelpFlag(value)).join(" ");

  if (topic === "") {
    return { command: "help", topic: null };
  }

  if (!isHelpTopic(topic)) {
    throw new Error(`No help for "${topic}". Choose one of: ${HELP_TOPICS.join(", ")}.\nNext: diagram-tours --help`);
  }

  return { command: "help", topic };
}

function isHelpTopic(value: string): value is HelpTopic {
  return (HELP_TOPICS as string[]).includes(value);
}

function parseServeArgs(options: Extract<ParsedCliArgs, { command: "serve" }>['options']): Extract<ParsedCliArgs, { command: "serve" }>['options'] {
  const target = options.target ?? ".";
  return { ...options, browser: options.browser === "prompt" ? "never" : options.browser, mode: "direct", hasExplicitTarget: true, target, targets: [target] };
}

function readFlag(
  input: string[],
  index: number,
  state: ReturnType<typeof createInitialState>
): number {
  const flag = input[index];
  const handler = FLAG_HANDLERS[flag];

  if (handler === undefined) {
    throw new Error(`Unknown flag "${flag}".`);
  }

  return handler(input, index, state);
}

function assignPositional(state: ReturnType<typeof createInitialState>, value: string): void {
  assignTarget(state, value);
}

function readFlagValue(flag: string, value: string | undefined): string {
  if (value === undefined || value.startsWith("--")) {
    throw new Error(`Expected a value after ${flag}.`);
  }

  return value;
}

function readPort(input: string): number {
  const port = Number(input);

  assertIntegerPort(port);
  assertPortRange(port);

  return port;
}

function assertIntegerPort(port: number): void {
  if (!Number.isInteger(port)) {
    throw new Error("Expected --port to be an integer.");
  }
}

function assertPortRange(port: number): void {
  if (port < 1 || port > 65_535) {
    throw new Error("Expected --port to be between 1 and 65535.");
  }
}

function assignBrowserPreference(
  state: ReturnType<typeof createInitialState>,
  browser: Exclude<BrowserPreference, "prompt">
): void {

  if (state.browser !== "prompt" && state.browser !== browser) {
    throw new Error("Choose either --open or --no-open.");
  }

  state.browser = browser;
}

function assignTarget(state: ReturnType<typeof createInitialState>, target: string): void {
  if (state.target !== null) {
    throw new Error("Only one target path may be provided.");
  }

  state.target = target;
}

function finalizeState(state: ReturnType<typeof createInitialState>): ParsedStartupArgs {
  return finalizeDirectOrWizardState(state);
}

function finalizeDirectOrWizardState(state: ReturnType<typeof createInitialState>): ParsedStartupArgs {
  const hasExplicitTarget = state.target !== null;

  return {
    browser: readBrowserPreference(state.browser, hasExplicitTarget),
    hasExplicitTarget,
    host: state.host,
    mode: readMode(),
    port: state.port,
    target: state.target,
    targets: state.target === null ? [] : [state.target]
  };
}

function readBrowserPreference(browser: BrowserPreference, hasExplicitTarget: boolean): BrowserPreference {
  if (hasExplicitTarget && browser === "prompt") {
    return "never";
  }

  return browser;
}

function readMode(): ParsedStartupArgs["mode"] {
  return "direct";
}

function parseSetupArgs(input: string[]): ParsedSetupArgs {
  const state = {
    agent: "prompt" as ParsedSetupArgs["agent"],
    agentPath: null as string | null,
    overwrite: false
  };

  for (let index = 0; index < input.length; index += 1) {
    const flag = input[index];

    if (!flag.startsWith("-")) {
      throw new Error(`Unexpected positional argument "${flag}" for setup.`);
    }

    index = readSetupFlag(input, index, state);
  }

  return state;
}

function readSetupFlag(input: string[], index: number, state: ParsedSetupArgs): number {
  const flag = input[index];
  const handler = SETUP_FLAG_HANDLERS[flag];

  if (handler === undefined) {
    throw new Error(`Unknown flag "${flag}" for setup.`);
  }

  return handler(input, index, state);
}

function assignSetupAgentMode(
  state: ParsedSetupArgs,
  agent: Exclude<ParsedSetupArgs["agent"], "prompt">
): void {
  if (state.agent !== "prompt" || state.agentPath !== null) {
    throw new Error("Choose only one setup agent installation mode.");
  }

  state.agent = agent;
}

function assignSetupAgentPath(state: ParsedSetupArgs, agentPath: string): void {
  if (state.agent !== "prompt" || state.agentPath !== null) {
    throw new Error("Choose only one setup agent installation mode.");
  }

  state.agent = "default";
  state.agentPath = agentPath;
}

function parseValidateArgs(input: string[]): ParsedValidateArgs {
  if (input.length === 0) {
    return {
      target: null
    };
  }

  assertSingleValidateTarget(input);

  return {
    target: input[0]!
  };
}

function assertSingleValidateTarget(input: string[]): void {
  if (input.length > 1 || input[0]!.startsWith("-")) {
    throw new Error("Expected validate to receive zero or one target path.");
  }
}

function parseInitArgs(input: string[]): ParsedInitArgs {
  const state = {
    overwrite: false,
    target: null as string | null
  };

  input.forEach((value) => readInitValue(value, state));

  if (state.target === null) {
    throw new Error("Expected init to receive a target path.");
  }

  return state as ParsedInitArgs;
}

function readInitValue(
  value: string,
  state: {
    overwrite: boolean;
    target: string | null;
  }
): void {
  if (value.startsWith("-")) {
    assignInitFlag(value, state);
    return;
  }

  assignInitTarget(state, value);
}

function assignInitFlag(
  value: string,
  state: {
    overwrite: boolean;
  }
): void {
  if (value !== "--overwrite") {
    throw new Error(`Unknown flag "${value}" for init.`);
  }

  state.overwrite = true;
}

function assignInitTarget(
  state: {
    target: string | null;
  },
  target: string
): void {
  if (state.target !== null) {
    throw new Error("Only one target path may be provided to init.");
  }

  state.target = target;
}

const SETUP_FLAG_HANDLERS: Partial<Record<
  string,
  (
    input: string[],
    index: number,
    state: ParsedSetupArgs
  ) => number
>> = {
  "--overwrite"(_input, index, state) {
    state.overwrite = true;
    return index;
  },
  "--agent"(_input, index, state) {
    assignSetupAgentMode(state, "default");
    return index;
  },
  "--no-agent"(_input, index, state) {
    assignSetupAgentMode(state, "none");
    return index;
  },
  "--agent-path"(input, index, state) {
    assignSetupAgentPath(state, readFlagValue("--agent-path", input[index + 1]));
    return index + 1;
  }
};

const FLAG_HANDLERS: Partial<Record<
  string,
  (
    input: string[],
    index: number,
    state: ReturnType<typeof createInitialState>
  ) => number
>> = {
  "--host"(input, index, state) {
    state.host = readFlagValue("--host", input[index + 1]);
    return index + 1;
  },
  "--port"(input, index, state) {
    state.port = readPort(readFlagValue("--port", input[index + 1]));
    return index + 1;
  },
  "--open"(_input, index, state) {
    assignBrowserPreference(state, "always");
    return index;
  },
  "--no-open"(_input, index, state) {
    assignBrowserPreference(state, "never");
    return index;
  },
  "--version"(_input, index, state) {
    state.mode = "version";
    return index;
  },
  "-v"(_input, index, state) {
    state.mode = "version";
    return index;
  }
};
