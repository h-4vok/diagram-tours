# Runtime Loading

This document explains the runtime contract for the published `diagram-tours` CLI and the repo-local contributor scripts.

## Runtime Source Of Truth

The packaged web player reads diagrams and tours from `DIAGRAM_TOUR_SOURCE_TARGET`.

`diagram-tours build [target]` resolves the same collection and emits a static player plus versioned `tours-data.json` into `dist` (or `--out <path>`). See [Static Demo Build Contract](./static-demo-contract.md) for the output layout, deep links, and hosting rules. Static output has no Node server dependency. Its browser runtime is bundled inline, so `--open` opens the generated `index.html` directly from `file://` without module CORS failures. Use `npx serve dist` only when you want to verify or deploy through HTTP.

Builds fail when the resolved collection contains skipped invalid tours. Pass `--continue` (or `--continue-on-error`) to publish valid entries while keeping skipped diagnostics in the payload. `--quiet` hides skipped tours; `--verbose` prints every diagnostic in them. The output of the player build tools appears only when that build fails.

That target may be:

- a directory containing Mermaid diagrams, `*.tour.yaml` files, or both
- a single `*.tour.yaml` file for authored preview
- a single `.mmd`, `.mermaid`, or `.md` file for generated fallback preview

The global CLI resolves and validates the operator's requested path first, then passes the final absolute path to the runtime through `DIAGRAM_TOUR_SOURCE_TARGET`.

## Global CLI Startup

The product entrypoint is:

```text
diagram-tours serve [target?] [--host <value>] [--port <value>] [--open|--no-open]
```

Behavior:

- no command prints the help; `serve` without a target uses the current directory
- `diagram-tours <path>` is the same as `diagram-tours serve <path>` when the path exists; a command name wins over a path with the same name, so use `serve build` or `./build`
- the browser does not open unless `--open` is passed
- the CLI prints one URL, how many tours are ready, and each skipped tour with its location
- port selection prefers `7733`, then falls back to another free localhost port unless the operator explicitly requested a port

The CLI is responsible for browser policy, host/port selection, and launching the packaged Node server. The SvelteKit runtime remains responsible for loading tours and serving the UI.

## Authoring Commands

The published CLI also includes authoring commands that do not start the runtime:

- `diagram-tours setup`
- `diagram-tours prompt-examples`
- `diagram-tours init <target>`
- `diagram-tours validate [target]`

Behavior:

- `setup` creates `.diagram-tours/instructions.md`, can optionally install a Codex agent file, then runs read-only discovery of the current directory (`readDiscoverySummary()` in the parser) and offers next actions; it never starts the server
- `prompt-examples` prints AI prompts and takes no arguments
- discovery ignores `.git`, `node_modules`, and `.diagram-tours` directories
- `init` accepts one target and derives scaffold mode from that target shape
- `validate` checks one authored `*.tour.yaml` file or all authored tours under a directory recursively, and exits with `1` when one has a problem or none is found
- `init`, `validate`, `build`, and commands that find nothing end with a `Next:` line; its paths are relative to the current directory

Supported `init` target shapes today:

- existing `.mmd` or `.mermaid` file: create sibling `*.tour.yaml` scaffold from generated fallback entry
- existing `.md` file with one Mermaid fenced block: create sibling `*.tour.yaml` that references that Markdown diagram
- existing `.md#fragment` target: create sibling `*-fragment.tour.yaml` for matching Mermaid block
- existing `.md` file with multiple Mermaid fenced blocks and no fragment: prompt the operator to choose one block, then create one sibling `*.tour.yaml`
- direct `*.tour.yaml` target path, even when file does not exist yet: create that authored tour file plus sibling starter `.mmd` diagram with same stem

`setup` runs interactively by default but also supports direct flags such as `--agent`, `--agent-path <path>`, `--no-agent`, and `--overwrite`. `init` supports `--overwrite` for replacing existing scaffold files and only allows `#fragment` on Markdown targets.

Examples:

```bash
diagram-tours init ./examples/flowchart/checkout-payment-flow.mmd
diagram-tours init ./docs/interview-offers-pipeline.md
diagram-tours init ./fixtures/markdown/checklist.md#details
diagram-tours init ./examples/flowchart/new-flow.tour.yaml
```

When operators preview a direct target, they must either pass `--open` or open the printed localhost URL manually. Direct targets do not launch the browser by default.

These commands are CLI-side authoring helpers. They do not change the runtime source of truth, which remains `DIAGRAM_TOUR_SOURCE_TARGET` for startup and browser preview.

## Contributor Startup

Repository contributors still have Bun-first helper scripts:

- `bun run dev`
- `bun run dev:open`
- `bun run dev <target>`
- `bun run dev:interactive`

Those scripts exist for local repo work and testing. They are not the publishable product runtime path.

## Directory Mode

When the source target is a directory, the parser:

1. walks the directory tree recursively
2. discovers authored `*.tour.yaml` files and standalone `.mmd` / `.mermaid` / `.md` diagrams
3. loads and validates authored tours
4. extracts Mermaid fenced blocks from Markdown files when needed and generates fallback tours for untoured diagrams
5. returns a collection of valid entries plus a list of skipped invalid authored tours

If no valid tours or diagrams are discovered, loading fails before the runtime starts. A build with `--continue` can publish without valid entries when there are skipped tours, so the static shell still exposes their diagnostics.

Directory mode is the default collection experience used by the web player.

## Single-File Preview

When the source target is a file, the parser:

1. loads exactly that tour or diagram source
2. resolves its Mermaid diagram
3. returns a collection containing the authored tour, the generated diagram fallback, or one generated entry per Mermaid block for Markdown targets

Single-file behavior by shape:

- `*.tour.yaml`: load exactly that authored tour entry
- `.mmd` or `.mermaid`: load one generated fallback entry for that diagram
- `.md`: load one generated fallback entry per Mermaid fenced block in that Markdown file

For Markdown files with multiple Mermaid fenced blocks, single-file preview still returns one generated entry per block.

If an Architecture block cannot render because its Mermaid 11.13.0 renderer IDs collide, single-file preview keeps the valid sibling entries and exposes a skipped diagnostic scoped to that block's heading fragment. `allowEmpty` does not collapse this partial result into a file-level diagnostic; I/O and other load failures retain their existing fail-closed behavior.

This mode is useful while authoring a specific tour or previewing one diagram because it removes unrelated content from the UI.

## Slug Generation

Each discovered entry receives a slug derived from its relative source path.

Examples:

- `examples/flowchart/checkout-payment-flow.tour.yaml` -> `flowchart/checkout-payment-flow`
- `examples/flowchart/checkout-payment-flow.mmd` -> `flowchart/checkout-payment-flow`
- `fixtures/markdown/checklist.md#details` -> `fixtures/markdown/checklist/details`
- `examples/flowchart/payments-platform-overview.tour.yaml` -> `flowchart/payments-platform-overview`
- `examples/nested/demo.tour.yaml` -> `nested/demo`

If the filename stem matches the containing directory name, the directory path becomes the slug.

## Runtime Flow

The end-to-end runtime path is:

1. `diagram-tours` resolves target, host, port, and browser-open behavior
2. the CLI launches the packaged `@diagram-tour/web-player` Node server
3. `+layout.server.ts` reads `DIAGRAM_TOUR_SOURCE_TARGET`
4. `@diagram-tour/parser` loads a resolved collection of authored and/or generated tours
5. layout data exposes both the collection and source-target metadata
6. `/` shows the home page, or redirects to the tour when there is only one; `[...tourSlug]/+page.ts` selects one entry by slug
7. the page reads `?step=` to choose the initial step
8. `tour-player.svelte` renders the tour and keeps navigation in sync with the URL

## Live Reload

With `diagram-tours serve` and `bun run dev`, an open page follows its sources: saving, adding, renaming or removing a `*.tour.yaml`, `.mmd`, `.mermaid` or `.md` file refreshes it within about a second, without a reload.

- The reader stays at the current step. If the tour got shorter, they move to its last step.
- A tour that no longer loads, such as a half-written file, keeps its last good version on the page and appears in `Issues`. The next valid save replaces it.
- A diagram that Mermaid cannot draw keeps the last drawing under an error message.
- Removing the open tour shows the "Tour not found" page. If no tour is left at all, the last ones stay.

`GET /_live` streams the version of the sources as server-sent events, and the page refreshes when that differs from the version it loaded. The server compares file times while a page is connected, instead of using file system events, so it also works on network drives and in containers. A hidden tab disconnects and catches up when it is shown. Static builds contain none of this.

## Invalid Tours

In directory mode, invalid authored tours do not stop the whole collection unless every discovered tour and diagram candidate fails.

Instead, invalid tours are reported in `collection.skipped` with:

- `sourcePath` and `sourceId`
- `diagnostics`: message, code, and line and column when known. The parser owns the message; the CLI and the `Issues` panel print it as it is

That lets the docs shell remain usable while still surfacing authoring problems, even when the directory only has raw diagrams.

## Route Behavior

`/` lists every tour when there is more than one, and opens the tour directly when there is only one. The list is grouped by folder when folders hold several tours each, and by kind of diagram otherwise. Up to eight tours are listed without groups.

The active tour is selected by slug.

Moving between steps replaces the browser history entry, so Back leaves the tour while the URL still names the step. The player remembers the last step of each tour in the browser (`diagram-tour:recent` in `localStorage`) to offer "Continue at step N of M". When storage is blocked, nothing is remembered and the player works the same.

The active step is selected by the optional `?step=` query parameter in live mode. Static mode uses hash routing (`#/tour/slug?step=N`) so the same `index.html` works on generic static hosts without rewrite rules.

Step behavior today:

- missing `step` starts at the first step
- non-integer `step` falls back to the first step
- values below range clamp to the first step
- values above range clamp to the last step

Each tour page has its own title, description, Open Graph and Twitter text, made from the tour title, its first step and its number of steps. They are in the HTML, so link previews do not need JavaScript. There is no preview image or absolute URL, because the server does not know its public address.

On a phone, a step zooms out until all its focused elements fit. If their text would then be too small and at least one of them is readable alone, the reader moves through them one by one with the control above the step navigation.

Unknown slugs produce a guided `404` page with a single recovery action back to the available tours.
