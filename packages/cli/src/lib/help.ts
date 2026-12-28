import type { HelpTopic } from "./types.js";

const MAIN_HELP = `Guided tours over your Mermaid diagrams.

Usage: diagram-tours <command> [options]
       diagram-tours <path>    Same as serve <path>

Commands:
  setup             Prepare this repository and find its diagrams
  init              Create a tour from a diagram
  validate          Check your tours
  serve             Open your tours in the browser
  build             Export a static site
  prompt-examples   Print prompts for your AI assistant

diagram-tours <command> --help for details
diagram-tours --version for the version
`;

const HELP: Record<HelpTopic, string> = {
  setup: `Usage: diagram-tours setup [options]

Prepare this repository: save authoring instructions and list the diagrams it has.
Without options it asks before it writes anything.

Options:
  --agent                Save the instructions and the Codex agent file, without asking
  --agent-path <path>    The same, with the agent file at another path
  --no-agent             Save only the instructions, without asking
  --overwrite            Replace files that exist

Example:
  diagram-tours setup
`,
  init: `Usage: diagram-tours init <file> [--overwrite]

Create a tour that you can edit.

  <file>.mmd, .mermaid    A tour for that diagram, next to it
  <file>.md               A tour for a Mermaid diagram in that file
                          Add #heading to pick one of several
  <file>.tour.yaml        A new tour with a new starter diagram

Options:
  --overwrite    Replace files that exist

Example:
  diagram-tours init docs/checkout.mmd
`,
  validate: `Usage: diagram-tours validate [path]

Check one .tour.yaml file, or every tour in a directory. Default: the current directory.
Exits with 1 when it finds a problem or no tours, so you can use it in CI.

Example:
  diagram-tours validate docs
`,
  serve: `Usage: diagram-tours serve [path] [options]

Serve a diagram, a tour, or a directory. Default: the current directory.

Options:
  --open           Open the browser
  --no-open        Do not open the browser (default)
  --port <port>    Use this port (default: 7733, or a free one)
  --host <host>    Listen on this host (default: 127.0.0.1)

Example:
  diagram-tours serve docs --open
`,
  build: `Usage: diagram-tours build [path] [options]

Export a static site. Default: the current directory, into dist.

Options:
  --out <path>    Write to this directory (default: dist)
  --overwrite     Replace the output directory if it exists
  --continue      Skip tours with problems and build the others
  --quiet         Do not list skipped tours
  --verbose       List every problem in skipped tours
  --open          Open the site when it is ready
  --no-open       Do not open the site (default)

Example:
  diagram-tours build docs --out site
`,
  "prompt-examples": `Usage: diagram-tours prompt-examples

Print prompts that you can paste into your AI assistant.
`
};

export const HELP_TOPICS = Object.keys(HELP) as HelpTopic[];

export function writeHelp(topic: HelpTopic | null): void {
  process.stdout.write(topic === null ? MAIN_HELP : HELP[topic]);
}
