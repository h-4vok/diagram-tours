# Static Demo Build Contract

What `diagram-tours build` guarantees, and what staging and production demo automation may rely on.

## Demo Source Of Truth

The demo is this repository's `./examples` directory at the ref being deployed. It is not the content of the npm package, which ships no examples.

Both environments run the same commands from a repository checkout, with Bun installed:

```bash
bun install --frozen-lockfile
bun run build
node packages/cli/dist/bin/diagram-tours.js build ./examples --out dist --overwrite
```

[`netlify.toml`](../netlify.toml) holds these commands, so a Netlify site connected to this repository gets a preview for each pull request and a staging demo from `main`. Publish `dist/`. Staging builds from `main`; production builds from the release tag. No environment variable, base-path option, or post-processing step differs between them.

## Build Command

```text
diagram-tours build [target] [--out <path>] [--overwrite] [--continue] [--quiet|--verbose] [--open|--no-open]
```

| Input | Behavior |
| --- | --- |
| `target` | Directory, `*.tour.yaml`, `.mmd`, `.mermaid`, or `.md`. Default: current directory. Directories are read recursively, skipping `.git`, `node_modules`, and `.diagram-tours`. |
| `--out` | Output directory, relative to the current directory. Default: `dist`. |
| `--overwrite` | Required when the output directory exists. The new build replaces it as a whole; a failed build leaves the previous one in place. |
| invalid tours | The build fails with a non-zero exit, names each broken file, and writes nothing. `--continue` (alias `--continue-on-error`) omits them and lists them in the `Issues` panel. |
| no diagrams or tours | The build fails with a non-zero exit, also with `--continue`. |

CI must not pass `--continue` for demo builds, so a broken example stops the deploy.

A build from a repository checkout compiles the player. A build from the installed npm package copies a prebuilt player. Both produce the layout below.

## Output Layout

```text
dist/
  index.html               the player: scripts, styles, and tour data inlined
  tours-data.json          { "version": 1, "collection": ... }, for external consumers
  <slug>/index.html        one small redirect page per tour, with its link preview text
  _app/, __data.json       SvelteKit build artifacts; publish them as they are
```

Only `index.html` and the `<slug>/index.html` pages are part of the routing contract. `index.html` is large (about 3.6 MB, 1.1 MB gzipped, for `./examples`), so enable compression on the host.

ZenUML and its cloud icons (3.3 MB) are a separate script under `_app/`, which the player loads the first time a reader opens a ZenUML tour. It is a classic script, so this also works offline from `file://`. Moving `index.html` without `_app/` breaks those tours.

### Slugs

A slug is the source path relative to the target directory, without its extension:

- `flowchart/checkout-payment-flow.tour.yaml` becomes `flowchart/checkout-payment-flow`
- `name/name.mmd` collapses to `name`
- each block of a multi-block Markdown file becomes `file/<heading-slug>`

Because slugs are relative to the target, building `./examples` and building the repository root give different URLs. Renaming or moving a source file breaks its links. Two sources that reduce to the same slug (`a.mmd` and `a.md`) are not supported.

## Deep Links And `?step=`

The canonical link is hash based, so the host never sees the tour or the step:

```text
<site>/#/<slug>?step=<n>
```

- `n` starts at 1. A missing or non-numeric value opens step 1; out-of-range values are clamped.
- The player keeps the URL in this form while the reader moves, so reload and copy-paste keep the tour and step.
- `<site>/<slug>/?step=<n>` and `<site>/<slug>/index.html?step=<n>` redirect to the canonical link.
- `<site>/` lists the tours. With a single tour, it opens that tour.
- An unknown slug opens the list with a note that the tour is not there. It is not a 404. With a single tour, it opens that tour.
- Moving between steps replaces the history entry, so the browser Back button leaves the tour.
- To share a tour in a chat or a document, send `<site>/<slug>/`: its preview shows the tour title and first step. A canonical link always previews as the site, because the part after `#` never reaches the server.

## Hosting Requirements

- Any static file host that serves `index.html` for a directory. No Node server.
- **No rewrites, redirects, or SPA fallback.** Do not add a catch-all rule to `index.html`: served from a deeper path, the player resolves its files from the wrong place.
- Root domain and subpath (`/demos/tours/`) use the same output. All references are relative; there is no base-path setting.
- `file://` works: open `dist/index.html`.
- The player makes no external requests of its own: the font is embedded.

To preview locally:

```bash
npx serve dist
```

## Relation To A Demo Wrapper

There is no separate demo command. A demo or CI wrapper is `diagram-tours build ./examples` with `--out` and `--overwrite`. A wrapper may choose the output directory and add host configuration such as cache or compression headers. It must not rewrite the generated files, add routing rules, or build from another source.

## Deploy Checklist

After a deploy, open `<site>/#/flowchart/payments-platform-overview?step=2` and `<site>/sequence/sequence-order-sequence/?step=3`. Each must show that tour at that step, with matching step text.
