# diagram-tours

`diagram-tours` lets you open supported Mermaid diagrams from any local repository and view them in a browser, with optional `*.tour.yaml` files to enrich the walkthrough.

It currently supports Mermaid flowcharts, sequence diagrams, Mindmaps, Sankey diagrams, pie charts, quadrant charts, XY charts, Gantt charts, timelines, user journeys, block diagrams, packet diagrams, and git graphs, plus use case and data flow diagrams authored as flowcharts. You can load them from:

- [Flowchart examples](examples/flowchart/) with `.mmd` or `.tour.yaml` pairs
- [Sequence examples](examples/sequence/)
- [Sankey examples](examples/sankey/)
- [Mindmap examples](examples/mindmap/)
- [Pie chart examples](examples/pie/)
- [Quadrant chart examples](examples/quadrant/)
- [XY chart examples](examples/xychart/)
- [Gantt examples](examples/gantt/)
- [Timeline examples](examples/timeline/)
- [User journey examples](examples/journey/)
- [Block examples](examples/block/)
- [Packet examples](examples/packet/)
- [Git graph examples](examples/git-graph/)
- [Use case examples](examples/use-case/)
- [Data flow examples](examples/data-flow/)
- Markdown files with fenced `mermaid` blocks, including AI-generated docs
- optional matching `*.tour.yaml` files for authored enrichment

## Install Globally

```bash
npm install -g diagram-tours
```

```bash
bun add -g diagram-tours
```

## Set Up A Repository (People And AI Assistants)

From the repository root:

```bash
diagram-tours setup
```

`setup` asks before saving anything, then tells you what it found and what to do next:

- `.diagram-tours/instructions.md`: tool-agnostic context for any AI assistant (and people): where to look for diagrams, how to preview them, how to write tours, and quality limits such as 4-8 short steps
- an optional Codex agent file that points at those instructions
- the diagrams you already have, with the command that opens each one
- an offer to scaffold starter tours, or to print AI prompts
- with no diagrams yet, a prompt that makes your AI assistant suggest 3 worth having first

Then tell your assistant: `Read .diagram-tours/instructions.md and suggest which diagram to tour first.`
`diagram-tours prompt-examples` prints ready-to-paste prompts any time. Writing tours by hand works too: `diagram-tours init <diagram.mmd>`, edit, `diagram-tours validate`.

## Run On Your Repo

Fastest path to first value: point `diagram-tours` at any Mermaid file, Markdown file with fenced Mermaid blocks, or a directory that contains them. Authored `*.tour.yaml` files are optional enrichment, not a prerequisite.

With more than one tour, the player opens on a home page that lists them and lets you continue a tour where you left it. A single tour opens directly. Search looks inside step texts and diagram labels too, and `?` shows the keyboard shortcuts.

To move around a large diagram, drag it with the mouse or drag the frame in the map. Hold Ctrl (or Cmd) and turn the wheel, or pinch on a trackpad, to zoom at the pointer.

If discovery finds invalid authored tours, the valid tours still load and the player surfaces the skipped authored files through the `Issues` panel with actionable diagnostics, including line and column when available.

Discover commands and usage:

```bash
diagram-tours --help
```

The current directory must already contain at least one supported input such as `.mmd`, `.mermaid`, `.md` with fenced Mermaid, or `*.tour.yaml`. If nothing valid is found, startup stops and prints the command that creates a first tour.

Open a directory directly (`serve` is optional when the path exists):

```bash
diagram-tours serve ./docs/architecture
diagram-tours ./docs/architecture
```

Open a single tour file directly:

```bash
diagram-tours serve ./examples/flowchart/checkout-payment-flow.tour.yaml
```

Open a single Mermaid diagram directly:

```bash
diagram-tours serve ./examples/flowchart/checkout-payment-flow.mmd
```

Open a Markdown file that contains Mermaid fences directly:

```bash
diagram-tours serve --open ./docs/interview-offers-pipeline.md
```

For direct targets, pass `--open` or open the printed localhost URL manually. Direct mode does not launch the browser by default.

The server prefers `http://127.0.0.1:7733` and automatically falls back to another free localhost port when needed.

## CLI Help

Run `diagram-tours --help` (or `-h`, or `help`) to see available commands. Every command explains itself: `diagram-tours <command> --help` or `diagram-tours help <command>`.

## Serve Flow

Running `diagram-tours serve` with no target serves the current directory.

When you pass a directory, Mermaid file, Markdown file with fenced Mermaid, or `*.tour.yaml` path to `serve`:

- the target is validated immediately
- the local URL is printed, with how many tours are ready
- each skipped tour is listed with its file, line, and column
- the browser does not open unless you ask for it with `--open`

## Validate Tours

Use `diagram-tours validate` to check one authored tour target or one directory tree without starting the browser:

```bash
diagram-tours validate
diagram-tours validate ./examples
diagram-tours validate ./examples/flowchart/checkout-payment-flow.tour.yaml
```

- no args means `.`.
- folders are recursive.
- each problem shows `file:line:column`, what is wrong, and the IDs you can use.
- the exit code is `1` when a tour has a problem or no tour is found, so it works in CI.

```text
✗ docs/flow.tour.yaml:5:13
  Step 1 focuses "strat", which is not in flow.mmd.
  Did you mean "start"? You can focus: start (Start), end (End)
1 tour checked, 1 with errors
Next: fix it, then run diagram-tours validate docs
```

Build a static site for the complete collection:

```text
diagram-tours build ./examples --out dist --open
npx serve dist
```

The full hosting contract (output layout, deep links, subpaths) is in [Static Demo Build Contract](docs/static-demo-contract.md).

`build` defaults to `dist`, refuses to replace an existing directory, and accepts `--overwrite`. It fails on invalid tours by default and names each broken file; use `--continue` to skip them and build the others. Use `--quiet` to hide skipped tours or `--verbose` to see every problem in them. The generated site includes `tours-data.json`, bundles its browser runtime inline so `--open` works directly from `file://`, and can be deployed to any static host.

## Key Flags

```text
diagram-tours serve [target?] [--host <value>] [--port <value>] [--open|--no-open]
```

- `--host <value>` sets the bind host
- `--port <value>` uses an explicit port and fails clearly if it is unavailable
- `--open` opens the browser after startup
- `--no-open` forces browser opening off

## Authoring Helpers

The published CLI also includes authoring-oriented commands:

```bash
diagram-tours setup
diagram-tours prompt-examples
diagram-tours init ./examples/flowchart/checkout-payment-flow.mmd
diagram-tours init ./docs/interview-offers-pipeline.md
diagram-tours init ./fixtures/markdown/checklist.md#details
diagram-tours init ./examples/flowchart/new-flow.tour.yaml
diagram-tours validate
diagram-tours validate ./examples
diagram-tours validate ./examples/flowchart/checkout-payment-flow.tour.yaml
```

- `diagram-tours setup` creates `.diagram-tours/instructions.md`, can optionally install a Codex agent file that points back to it, then summarizes the diagrams it found. Run it with no flags for the interactive flow (one `y/N` question per file, then next actions), or use `--agent`, `--agent-path <path>`, or `--no-agent`, which install the instructions and ask nothing. `--overwrite` replaces existing files without asking for confirmation.
- `diagram-tours prompt-examples` prints three ready-to-paste AI prompts.
- `diagram-tours init <target>` scaffolds authored tours in one of two ways. Point it at `.mmd`, `.mermaid`, or `.md` to derive an editable `*.tour.yaml` from an existing diagram source, or point it at a new `*.tour.yaml` path to create a valid starter tour plus a sibling `.mmd` diagram. Use `--overwrite` if you want to replace an existing scaffold. It ends with the command that opens the new tour.
- `diagram-tours validate [target]` validates one authored `*.tour.yaml` file or all authored tours under a directory tree. With no target, it validates the current directory recursively.

## Diagrams And Tour Files

Raw diagrams work immediately. If a diagram has no authored tour yet, `diagram-tours` generates a fallback walkthrough automatically:

- an overview step for the whole diagram
- one step per addressable Mermaid diagram element in source order

For flowcharts, that means one step per Mermaid node. For sequence diagrams, that means one step per explicit participant plus one step per explicitly tagged message. For Sankey diagrams, that means one step per Sankey node in source order.

Sankey diagrams use `sankey-beta` with CSV-like rows. In authored tours, Sankey `focus` values and `{{text references}}` use raw visible node labels such as `Gateway` or `Fraud Review`. If the same visible label appears more than once, the first source-order match wins.

Add a `*.tour.yaml` file only when you want richer titles, custom step text, curated focus groups, and label interpolation.

For repo-local AI and authoring conventions, you can commit `.diagram-tours/instructions.md` and keep it as the stable file that agents and contributor docs reference.

Markdown files with fenced `mermaid` blocks work too. If one Markdown file contains multiple Mermaid blocks, `diagram-tours` generates one entry per block. Authored tours can target a specific block with a fragment such as `diagram: ./checklist.md#details`.

Version 1 tour files look like this:

```yaml
version: 1
title: Payment Flow
diagram: ./flowchart/checkout-payment-flow.mmd

steps:
  - focus:
      - api_gateway
    text: >
      The {{api_gateway}} is the public entry point.
```

The player resolves `{{api_gateway}}` to the Mermaid node label, highlights the focused nodes, and keeps the current step in the URL with `?step=`.

## Sequence Diagrams

Sequence diagrams are supported too. To make a message addressable from `focus` or `{{references}}`, begin the Mermaid message label with `[message_id] `:

```mermaid
sequenceDiagram
  participant customer as Customer
  participant api as API Gateway

  customer->>api: [submit_order] Submit order
```

That makes both `focus: [submit_order]` and `{{submit_order}}` resolve to `Submit order`.

## Contributors

Use [AGENTS.md](AGENTS.md) as the default implementation policy.

- [Contributor Workflow](docs/contributor-workflow.md)
- [Principles Index](docs/principles/README.md)
- [Releasing](docs/releasing.md)

The shipped example library is grouped by diagram type under `examples/`: [flowchart](examples/flowchart/), [decision-tree](examples/decision-tree/), [sequence](examples/sequence/), [sankey](examples/sankey/), and [mindmap](examples/mindmap/). `decision-tree/eligibility-flowchart` demonstrates independently focusable yes/no branches; `decision-tree/eligibility-mindmap` presents the same decision as focusable topics. Other examples include `checkout-payment-flow`, `flowchart-addressability`, `sequence-order-sequence`, `claims-intake`, `payments-platform-overview`, `sankey-ops-review`, and `release-plan`.

## Repository Packages

```text
packages/
  cli/         published global CLI
  core/        shared domain types
  parser/      Mermaid + YAML loading and validation
  web-player/  packaged SvelteKit runtime used by the CLI
```
