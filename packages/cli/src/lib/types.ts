export type BrowserPreference = "always" | "never" | "prompt";

export type StartupMode = "direct" | "validate" | "version" | "wizard";

export interface ParsedStartupArgs {
  browser: BrowserPreference;
  hasExplicitTarget: boolean;
  host: string;
  mode: StartupMode;
  port: number | null;
  target: string | null;
  targets: string[];
}

export interface ParsedSetupArgs {
  agent: "default" | "none" | "prompt";
  agentPath: string | null;
  overwrite: boolean;
}

export interface ParsedValidateArgs {
  target: string | null;
}

export interface ParsedInitArgs {
  overwrite: boolean;
  target: string;
}

export interface ParsedBuildArgs {
  browser: Exclude<BrowserPreference, "prompt">;
  continueOnError: boolean;
  logLevel: "normal" | "quiet" | "verbose";
  out: string;
  overwrite: boolean;
  target: string;
}

export interface PromptIo {
  question(prompt: string): Promise<string>;
  write(text: string): void;
}

export type HelpTopic = Exclude<ParsedCliArgs["command"], "help" | "version">;

export type ParsedCliArgs =
  | { command: "help"; topic: HelpTopic | null }
  | { command: "init"; options: ParsedInitArgs }
  | { command: "prompt-examples" }
  | { command: "build"; options: ParsedBuildArgs }
  | { command: "setup"; options: ParsedSetupArgs }
  | { command: "serve"; options: ParsedStartupArgs }
  | { command: "validate"; options: ParsedValidateArgs }
  | { command: "version" };

export interface ResolvedLaunchOptions {
  browser: Exclude<BrowserPreference, "prompt">;
  host: string;
  port: number | null;
  target: string;
}

export interface ServerBinding {
  host: string;
  port: number;
}
