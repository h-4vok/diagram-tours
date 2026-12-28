# Tour Specification v1

This document defines version 1 of the Diagram Tour contract.

A tour is a guided walkthrough over a Mermaid diagram. Version 1 is intentionally small, linear, and predictable.

This document describes the authored YAML contract. The runtime can also generate fallback tours directly from Mermaid diagrams when no YAML tour is present, but that generation behavior is not part of the `tour.yaml` schema itself.

Changes to this contract must be accompanied by updated tests and synchronized documentation.

## Goals

Version 1 prioritizes:

- simplicity
- readability
- predictable parsing
- easy authoring

## File Format

Tours are authored as YAML when you want to enrich a Mermaid diagram with curated steps.

Example:

```yaml
version: 1
title: Payment Flow
diagram: ./flowchart/checkout-payment-flow.mmd

steps:
  - focus:
      - api_gateway
    text: >
      The {{api_gateway}} receives requests from {{client}}.

  - focus:
      - validation_service
    text: >
      The {{validation_service}} verifies the request before processing.
```

## Root Fields

### `version`

Required.

```yaml
version: 1
```

Only version `1` is supported.

### `title`

Required.

```yaml
title: Payment Flow
```

Must be a non-empty string.

### `diagram`

Required.

```yaml
diagram: ./flowchart/checkout-payment-flow.mmd
```

Must be a non-empty string path to a Mermaid diagram source.

Supported authored targets include:

- standalone Mermaid files such as `./flowchart/checkout-payment-flow.mmd`
- Markdown files with fenced Mermaid blocks such as `./checklist.md`

If a Markdown file contains multiple Mermaid blocks, the path must include a fragment that selects one block:

```yaml
diagram: ./checklist.md#details
```

The referenced diagram must contain addressable Mermaid references.

For flowcharts, that means node IDs that start with a letter and then use only letters, digits, or underscores:

```mermaid
api_gateway[API Gateway]
decision{Decision}
queue[(Queue)]
manual_review[/Manual Review\]
metadata@{ shape: rect, label: "Metadata Node" }
api_gateway --> response
```

Bare linked endpoints such as `api_gateway --> response` are addressable too. Their fallback label is the ID until the diagram later gives that ID an explicit label.

For sequence diagrams, that means:

- explicit participant or actor declarations such as `participant api as API Gateway`
- explicit message IDs inside the message text such as `api->>db: [validate_request] Validate request`

### `steps`

Required.

```yaml
steps:
  - ...
```

Must be a non-empty array.

Tours are linear in version 1. Branching is not supported.

## Step Fields

Each step must be an object with:

- `focus`
- `text`

Example:

```yaml
- focus:
    - api_gateway
  text: >
    The {{api_gateway}} receives requests from {{client}}.
```

### `focus`

Required.

```yaml
focus:
  - api_gateway
  - validation_service
```

Rules:

- must be an array
- may contain zero or more diagram-element IDs
- each entry must be a non-empty string
- each ID must exist in the Mermaid diagram

Valid examples:

```yaml
focus: []
```

```yaml
focus:
  - api_gateway
```

```yaml
focus:
  - payment_service
  - payment_provider
```

`focus: []` is valid and represents a step with no specific diagram-element emphasis. A player may use that for an overview, neutral state, or context reset.

### `text`

Required.

```yaml
text: >
  The {{api_gateway}} receives requests from {{client}}.
```

Must be a non-empty string.

The text may reference diagram elements through inline references.

## Diagram Element References

Inside step text, diagram-element references use this syntax:

```text
{{node_id}}
```

Example:

```text
The {{api_gateway}} sends the request to {{validation_service}}.
```

Resolution behavior:

1. locate the referenced diagram-element ID in the Mermaid diagram
2. read the element label
3. replace the reference with that label

Example:

```text
The {{api_gateway}} forwards requests.
```

becomes:

```text
The API Gateway forwards requests.
```

## Validation Rules

A tour is invalid if any of the following are true:

- the document root is not an object
- `version` is missing
- `version` is not `1`
- `title` is missing
- `title` is not a non-empty string
- `diagram` is missing
- `diagram` is not a non-empty string
- `steps` is missing
- `steps` is not an array
- `steps` is empty
- a step is not an object
- `focus` is not an array
- a `focus` entry is empty or not a string
- a `focus` entry references an unknown Mermaid diagram element ID
- `text` is missing
- `text` is not a non-empty string
- `text` references an unknown Mermaid diagram element ID

Errors should be descriptive and actionable.

The current parser includes contextual information such as the tour source path and, when relevant, the step number, field, and source line/column when that location can be mapped from the authored YAML.

Example:

```text
✗ examples/flowchart/checkout-payment-flow.tour.yaml:12:9
  Step 2 focuses "validation", which is not in checkout-payment-flow.mmd.
  You can focus: client (Client), api_gateway (API Gateway), validation_service (Validation Service), ...
```

The published CLI exposes that validation through:

```bash
diagram-tours validate
diagram-tours validate ./examples
diagram-tours validate ./examples/flowchart/checkout-payment-flow.tour.yaml
```

Validation is authored-tour focused:

- a single `*.tour.yaml` target validates exactly that file
- a directory target validates authored `*.tour.yaml` files recursively beneath it
- raw diagrams are not considered validation targets for this command

When a workspace contains invalid authored tours, the player may still load valid tours and expose the skipped authored files through the `Issues` panel with grouped per-file diagnostics.

## Mermaid Requirements

Version 1 supports Mermaid flowcharts, sequence diagrams, state diagrams, Entity Relationship diagrams, ZenUML diagrams, class diagrams, common Sankey diagrams, pie charts, quadrant charts, and XY charts.

Flowchart node IDs must match `[A-Za-z][A-Za-z0-9_]*`.

```mermaid
flowchart LR
  client[Client] --> api_gateway[API Gateway]
  api_gateway --> validation_service(Validation Service)
  validation_service --> decision{Decision}
  decision --> archive
  queue@{ shape: rect, label: "Queue" }
```

In this example, the usable IDs are:

```text
client
api_gateway
validation_service
decision
archive
queue
```

Flowchart labels can come from common Mermaid node forms such as `id[Label]`, `id(Label)`, `id{Label}`, `id((Label))`, bracket variants like database or trapezoid nodes, and `id@{ shape: ..., label: "Label" }`. Bare linked endpoints such as `archive` use the ID as the fallback label. If the same ID appears later with a new explicit label, the first source position is kept and the latest explicit label is used.

Every rendered flowchart link is a focusable transition, including unlabeled, chained, and multi-target links. `decision -->|Yes| approved` and `decision -- No --> review` use `transition-decision-to-approved-yes` and `transition-decision-to-review-no`. Unlabeled links use the same endpoint pattern with `unlabeled`; punctuation-only labels use `branch`, and repeated keys receive the next available numeric suffix in source order. Key allocation reserves actual suffixed candidates across overlapping label families, including `Unlabeled 2` and repeated `Unlabeled`. Chained and multi-target statements expand in Mermaid source order. The displayed label is `Source → Target: Label`, or `Source → Target` when unlabeled. Focusing a transition focuses its rendered edge and visible label while leaving endpoint nodes as separate targets.

Flowchart subgraph boundaries are focusable groups. An explicit subgraph ID uses `group-<source-id>`; Mermaid 11.13.0 accepts IDs beginning with a letter, underscore, or digit, such as `_region` and `123`, and those characters are preserved in the key. Unquoted titles can contain Unicode letters. A title-only subgraph uses `group-<parent-path>-<normalized-title>`; unquoted multiword titles such as `subgraph Region One` and Unicode titles are supported. Title normalization lowercases text and replaces each run of non-letter/digit characters with `-`. Repeated keys receive the next numeric suffix in source order. A group target covers its rendered boundary and title; contained nodes and connectors remain separate targets. Mermaid class/style directives and `click` tooltips remain unchanged visual or interaction metadata, not identity. Generated flowchart tours keep their existing overview plus one step per node behavior. See [`examples/decision-tree/eligibility-flowchart.tour.yaml`](../examples/decision-tree/eligibility-flowchart.tour.yaml) and [`examples/flowchart/component-platform.tour.yaml`](../examples/flowchart/component-platform.tour.yaml).

Sequence diagrams support two addressable element kinds:

- participants declared with `participant` or `actor`; use their Mermaid source IDs
- messages whose labels begin with `[message_id] `

Example:

```mermaid
sequenceDiagram
  participant customer as Customer
  participant api as API Gateway

  customer->>api: [submit_order] Submit order
```

In this example, the usable IDs are:

```text
customer
api
submit_order
```

The user-facing label for `submit_order` is `Submit order`.

Within one sequence diagram, addressable participant IDs and message IDs must be unique across the whole diagram.

Sequence focus elements and generated overview targets follow their source order. The `[message_id]` tag is hidden from the rendered message label. All other valid Mermaid syntax remains in the render source. Lifelines, activation bars, notes, and `alt`, `opt`, `loop`, `par`, `critical`, and other sequence frames are rendered context, not independent focus targets. A tagged message inside a frame remains focusable. An untagged message is not a focus target. These context constructs have no stable independent source ID in this contract, so authors must not use Mermaid-generated SVG IDs.

ZenUML diagrams use the Mermaid `zenuml` syntax and preserve the complete source for Mermaid rendering. Their focus keys are parser-derived: actors use `actor-<source-name>`; interactions use `interaction-<parent-path>-<interaction-name>`; named `if`, `while`, `for`, `forEach`, `foreach`, and `loop` groups use `block-<parent-path>-<block-kind>-<condition>`. Names use lower-case kebab case with camel-case boundaries. Nested call and named-block keys include their source parent path. Repeated semantic keys are disambiguated with `-2`, `-3`, etc. in source order. For example, `OrderService.submit()` inside `while(cartHasItems) { ... }` is `interaction-while-cart-has-items-order-service-submit`, and the loop is `block-while-cart-has-items`. Authors use these keys in `focus` and `{{key}}` text references; Mermaid-generated SVG IDs are not stable authoring keys.

Explicit actor declarations and actors inferred from interactions, calls, messages, creations, and returns are focusable. Named conditional and loop groups focus the rendered group while their inner interactions remain independently focusable. Lifelines and rendering decorations, comments, titles, anonymous delimiters, `else`/`catch`/`finally` markers, and anonymous `opt`, `par`, `try`, `catch`, and `finally` blocks remain context. Unknown ZenUML references identify the expected actor, interaction, or block key in their diagnostic. See [`examples/zenuml/checkout-zenuml.tour.yaml`](../examples/zenuml/checkout-zenuml.tour.yaml) for an authored tour.

State diagrams use `stateDiagram-v2` and preserve their full source. Rendered named and implicit states, including standalone state IDs, nested/composite states, and `<<choice>>`, `<<fork>>`, and `<<join>>` pseudostates (or `[[...]]` forms), use `state-<parent-path>-<state-id>` keys. A bare `state Waiting` declaration does not render by itself and has no focus key. Mermaid merges repeated raw state IDs across composite scopes into one rendered state, keyed by its first occurrence; use unique source IDs when separate focus targets are needed. IDs are normalized to lower-case kebab case with camel-case boundaries. State display labels use a quoted alias label, otherwise the first Mermaid `StateId: Visible label` description, otherwise the source ID. Rendered Mermaid `-->` transitions, including self-transitions and transitions using `[*]`, are focusable with `transition-<source-state-key>-to-<destination-state-key>-<event-guard-label>`; unlabeled transitions use `unlabeled`, and collisions receive the next available numeric suffix in source order. Mermaid's default Dagre renderer collapses multiple self-transitions on the same state into the last declared loop, so only that visible loop receives a focus key; earlier loops have no rendered target. Display labels combine the source state, destination state, and transition label. The `[*]` marker, direction declarations, notes, and comments remain context; Mermaid `click` tooltips remain available but are not focus targets. Mermaid-generated SVG IDs are not stable authoring keys. See [`examples/state/review-lifecycle.tour.yaml`](../examples/state/review-lifecycle.tour.yaml).

Mindmaps use the first real Mermaid `mindmap` header and preserve their full source. The header may include its root on the same line or place it on the next line. Every topic is a focus target, including the root, shaped topics, and topics at every depth. A unique shaped node's Mermaid source ID is used exactly as its focus key. A plain text topic uses `mindmap-<parent-path>-<topic>`: each ancestor with an ID contributes that exact ID, while other ancestors and the topic contribute lower-case kebab-case labels with camel-case boundaries separated. Duplicate IDs and derived keys receive the next available numeric suffix in source order. For example, `Interviews` beneath `plan((Release plan))` and `research[Customer research]` uses `mindmap-plan-research-interviews`. Focus keys are stable authoring IDs, not Mermaid-generated SVG node numbers. Quoted, bracketed, and multiline shape labels remain one focus target; quotes and Markdown formatting are removed from the display label. Branch connectors, indentation, and layout are structural context and stay visible when a topic is focused. Separate `::icon(...)` and `:::class` decoration lines are not targets; emoji in a topic remains part of its label. Mermaid Mindmap has no native per-node tooltip syntax, so Mermaid-specific tooltips are not produced. See [`examples/mindmap/release-plan.tour.yaml`](../examples/mindmap/release-plan.tour.yaml).

Entity Relationship diagrams use Mermaid `erDiagram` syntax and preserve their complete source. Entities use their Mermaid source IDs as focus keys; any entity alias changes its display label only. Attributes use `attribute-<entity-slug>-<attribute-slug>`, with duplicate keys disambiguated by a source-order numeric suffix. Each attribute target includes its whole rendered row with type, name, PK/FK/UK markers, and comment; its display label is `Entity.attribute`. Relationships use `relationship-<source-slug>-to-<target-slug>-<role-slug>-<source-cardinality>-<identifying-type>-<target-cardinality>`. Slugs lowercase text, remove accents, and replace punctuation or whitespace with hyphens. Cardinality slugs are `one`, `zero-or-one`, `one-or-more`, `zero-or-more`, and `unknown`; line types are `identifying` or `non-identifying`. Unlabeled relationship roles use `relationship`. For example, `CUSTOMER ||--o{ SALES_ORDER : places` uses `relationship-customer-to-sales-order-places-one-identifying-zero-or-more` and displays `CUSTOMER — places → SALES_ORDER (one, identifying, zero-or-more)`. Mermaid role formatting is resolved to visible text for keys and labels; role text is never used to match the SVG target. The player validates native edge identity, endpoint cardinalities, and solid/dashed line type before annotating a relationship. Focusing a relationship highlights the connector and its label together; its endpoints remain independent entity targets. For self-referencing relationships on one entity, only the latest has an independent focus key because Mermaid 11.13 reuses the same synthetic path and label IDs for earlier loops. Entity titles, style metadata, and separators remain context. Mermaid 11.13's ER syntax has no native click-tooltip directive. See [`examples/entity-relationship/order-fulfillment.tour.yaml`](../examples/entity-relationship/order-fulfillment.tour.yaml).

Pie charts use Mermaid `pie` syntax and preserve their complete source. Every slice is one focus target whose key is its category label without the surrounding quotes, such as `Object storage`; any `"` or `\` inside a label is left out of the key, a line break counts as a space, and Mermaid entities are decoded, so `R#amp;D` has the key `R&D`. If two labels then share a key, the later one takes `-2`, `-3`, and so on in source order. Focusing a slice highlights its arc, its percentage, and its legend entry. Mermaid 11.13.0 keeps only the first slice of a repeated label, so repeated labels have one target with the first value. Mermaid draws no arc for a slice below 1% of the total; that slice stays focusable through its legend entry. The player omits the percentage of a slice below 4%, where the text is wider than the slice; add `showData` to print the values in the legend. The title, `showData`, `accTitle`, `accDescr`, and theme directives still render but are context, not targets. Mermaid pie charts have no native tooltips. See [`examples/pie/cloud-spend.tour.yaml`](../examples/pie/cloud-spend.tour.yaml).

Quadrant charts use Mermaid `quadrantChart` syntax and preserve their complete source. Every plotted point is a focus target whose key is its label without quotes and with Mermaid entities decoded, such as `ERP migration`; repeated labels take `-2`, `-3`, and so on in source order. A `:::class` suffix and `radius`, `color`, `stroke-width`, or `stroke-color` styles are not part of the key. Each resolved point keeps its `x`, `y`, and quadrant number. A quadrant is a group target under its Mermaid key, `quadrant-1` (top right), `quadrant-2` (top left), `quadrant-3` (bottom left), or `quadrant-4` (bottom right), and only when the source gives it a label. Focusing a quadrant highlights its region and label; the points inside stay separate targets. The title, axes, axis labels, and grid lines render as context, as do quadrants without a label. Mermaid quadrant charts have no native tooltips. See [`examples/quadrant/platform-backlog.tour.yaml`](../examples/quadrant/platform-backlog.tour.yaml).

XY charts use Mermaid `xychart-beta` or `xychart` syntax, vertical or horizontal, and preserve their complete source. Each `bar` and `line` series is a group target, `series-<name>`, and each value is a target of its own, `point-<series>-<x value>`. Names and x values are lower-case kebab case without accents, with Mermaid entities decoded first, so `bar "Average reply"` with the category `May` gives `series-average-reply` and `point-average-reply-may`. An unnamed series is called by its type and its position among all series, such as `series-bars-1` or `series-line-2`. On a numeric axis the x value is the one Mermaid computes by spreading the values evenly over the range, rounded to four decimals: `x-axis 2020 --> 2022` with three values gives `2020`, `2021`, and `2022`. Decimal points become hyphens and a leading minus sign becomes `minus-`. Without an x-axis the positions start at 1. Repeated keys take `-2`, `-3`, and so on in source order. Each resolved point keeps its series, x value, and y value. Values beyond the last category are not drawn and have no key. On a numeric axis, rounding inside Mermaid can also leave the last value undrawn, as with `x-axis 2020 --> 2025` and four values; that value has no key either.

Focusing a series highlights all its marks and its legend entry; focusing a point highlights its mark and shows its value. The value of a point outside the axis range appears at the edge of the plot. Mermaid 11.13.0 draws a line as one path and never prints series names, so the player adds a marker per line value and a legend of the named series. The chart title, axes, axis titles, ticks, and category labels render as context, not targets. Mermaid XY charts have no native tooltips. See [`examples/xychart/support-response.tour.yaml`](../examples/xychart/support-response.tour.yaml).

Block diagrams use Mermaid `block-beta` or `block` syntax and preserve their complete source. Every named block is a focus target under its source ID: plain and shaped blocks, block arrows such as `intake<["Payments"]>(right)`, and nested groups declared with `block:<id>`. The display label is the visible text, or the ID when there is none; a repeated ID keeps its first position and its latest explicit label. Connectors use `relationship-<source-slug>-to-<target-slug>-<label-slug>`, with `unlabeled` when they carry no text and a source-order numeric suffix for repeats, and display `Source → Target: Label`. Focusing a connector highlights its line and label; focusing a group highlights its boundary while its inner blocks stay separate targets. Columns, widths, `space` cells, block-arrow directions, `classDef`, `class`, and `style` are layout or styling context. An anonymous `block ... end` has no source ID, so it renders without a key. Mermaid 11.13 draws only the last block of a chained link such as `a --> b --> c`, so only that block gets a key: write one link per line. Block syntax has no native tooltips. Mermaid character entities such as `#quot;` are decoded in labels and connector keys (see [Character Entities](#character-entities)). Block comments must have their own line: Mermaid 11.13 draws the words of a trailing `%%` comment as blocks. See [`examples/block/card-payment-hub.tour.yaml`](../examples/block/card-payment-hub.tour.yaml).

Packet diagrams use Mermaid `packet` or `packet-beta` syntax and preserve their complete source. `packet` focuses the whole packet, including its title; its display label is the `title` statement, then the frontmatter title, then `Packet`. Each field uses `field-<label-slug>`, with a source-order numeric suffix for repeated names, and displays its name with its bits, such as `Source Port (bits 0-15)`. A field whose name has no letters or digits uses its position instead, such as `field-bits-26-31`. Absolute ranges (`0-15`), single bits (`16`), and relative widths (`+8`) are supported. A field that crosses a row boundary is drawn as several segments that focus together. Mermaid packet syntax has no nested or grouped fields: focus several field keys in one step instead. Mermaid character entities such as `#quot;` and `#35;` are decoded in names, keys, and the `title` statement, but not in the frontmatter title, where Mermaid draws them literally. Escaped control characters such as `\n` and `\t` become spaces, so `"Source\nPort"` is `field-source-port`. Bit numbers, row breaks, and accessibility text are visual context, and packet syntax has no native tooltips. See [`examples/packet/smart-meter-frame.tour.yaml`](../examples/packet/smart-meter-frame.tour.yaml).

Git graphs use Mermaid `gitGraph` syntax in any direction and preserve their complete source. A commit with an explicit `id`, including a merge or a `REVERSE` or `HIGHLIGHT` commit, uses that ID as its key. Commits without an ID use source-based keys: `commit-<branch>-<n>` for the nth commit on a branch, counting merges and cherry-picks, `merge-<source>-into-<target>` for merges, and `cherry-pick-<id>-onto-<branch>` for cherry-picks. The `id` of a cherry-pick names the copied commit, not the copy. Branches use `branch-<name>`, including the main branch and a configured `mainBranchName`. Display labels decode Mermaid character entities such as `#quot;`; keys keep the entities as written in the source. In quoted IDs, a backslash escape is resolved first: `\n` and `\t` become a space, and `\"` becomes `"`. Explicit IDs win a collision and repeated generated keys get source-order suffixes. Mermaid keeps only the latest commit when an ID repeats, and so does the tour. Avoid the IDs `commit-merge` and `commit-reverse`: they match class names Mermaid uses, so that graph loses its commit label highlights. Checking out or merging an undeclared branch, or cherry-picking an unknown commit, is an error.

A tag belongs to its commit and focuses with it. Focusing a branch highlights its label, not its commits. Lanes, connection lines, and accessibility text are visual context, and git graph syntax has no native tooltips. See [`examples/git-graph/mobile-release.tour.yaml`](../examples/git-graph/mobile-release.tour.yaml).

## Character Entities

Pie, quadrant, XY, Gantt, timeline, journey, Block, Packet, and Git graph labels decode numeric entities such as `#35;` and these named ones: `#amp;`, `#apos;`, `#copy;`, `#euro;`, `#gt;`, `#hellip;`, `#lt;`, `#mdash;`, `#nbsp;`, `#ndash;`, `#pound;`, `#quot;`, `#reg;`, and `#trade;`. Other names stay in their source form in tour labels, even when Mermaid draws the character.

## Focus Semantics

### Gantt charts

Mermaid `gantt` diagrams use the `gantt` type. A task's explicit source ID is its focus key. Tasks without an ID use `task-<section-slug>-<label-slug>`, without the section part when the task has no section. Sections with at least one task use `section-<name-slug>`. Slugs lowercase text, remove accents, and replace punctuation or whitespace with hyphens. Mermaid entities are decoded first, in keys and in display labels. Numeric entities such as `#35;` always work. The supported named entities are `amp`, `apos`, `copy`, `euro`, `gt`, `hellip`, `lt`, `mdash`, `nbsp`, `ndash`, `pound`, `quot`, `reg`, and `trade`; any other name stays as written, so use its number instead. Explicit task IDs must be unique, because tasks that share an ID and a label can swap in compact mode. Explicit IDs are reserved first; other collisions receive a numeric suffix in source order. Display labels are the task label and the section name. Milestones and `vert` markers are tasks. A task target covers its bar and label, including dates, duration, and `active`, `done`, or `crit` status; a section target covers its title and all of its rows. Dependencies have no key because Mermaid 11.13 does not draw them. A `#` in a task or section name is text.

In Gantt charts, timelines, and user journeys, the player highlights nothing when the shapes Mermaid draws do not match the parsed targets.

### Timelines

Mermaid `timeline` diagrams use the `timeline` type. Sections use `section-<name-slug>`, periods use `period-<section-slug>-<period-slug>`, and events use `event-<section-slug>-<period-slug>-<event-slug>`; the section part is omitted when the timeline has no sections. Slugs follow the Gantt rules above, and collisions receive a numeric suffix in Mermaid's drawing order. Display labels are the section name, the period, and `<period>: <event>`. A colon separates events only when whitespace follows it, so an event can contain `09:30`; Mermaid 11.13 rejects a colon inside a period. In `section Phase 2: Build`, Mermaid names the section `Phase 2` and draws `Build` as an event of the previous period; write `#58;` for a literal colon in a section name. A `#` starts a comment in a period and is text in an event or section name; write `#35;` to draw it in a period. Focusing an event keeps its period marked as context, focusing a period marks its events, and focusing a section marks all of its cards. Periods before the first section are not drawn by Mermaid and have no key.

### User journeys

Mermaid `journey` diagrams use the `journey` type. Sections use `section-<name-slug>`, actions use `action-<section-slug>-<action-slug>`, and actors use `actor-<name-slug>`; the section part is omitted for actions before the first section. Slugs follow the Gantt rules above, and collisions receive a numeric suffix in source order. A section name that returns after another section is drawn again and has its own suffixed key. Display labels are the section, action, and actor names. The score and the actor dots belong to their action. Focusing a section marks its actions as context, and focusing an actor marks its dots and actions. A `#` starts a comment; write `#35;` to draw it. Sections without actions are not drawn by Mermaid and have no key.

### C4 diagrams

For `Deployment_Node`, a named `$type` contributes to the visible group identity used to map `deployment-<alias>` and its contained elements. If `$type` is omitted, Mermaid displays its default `[node]` type, which is also included in that identity.

`C4Context`, `C4Container`, `C4Component`, `C4Dynamic`, and `C4Deployment` share the `c4` diagram type. Use source-alias keys `person-<alias>`, `system-<alias>`, `container-<alias>`, `component-<alias>`, `deployment-<alias>` for deployment nodes, and `boundary-<alias>` for C4 boundaries. Relationships use their source-order keys, `relationship-<number>`, and display their rendered endpoints, label, and Mermaid's visible `[technology]` text; a label ending in parentheses stays part of the label. Mermaid 11.13.0 replaces an earlier relationship for the same directed endpoints with the last declaration while retaining that renderer position. Only the final visible relation has a key: for `Rel(a,b,"First")`, `Rel(a,b,"Second")`, `Rel(b,c,"Third")`, the target keys are `relationship-2` for `Second` and `relationship-3` for `Third`; `relationship-1` is unknown because it has no SVG target. Named arguments such as `$descr`, `$techn`, and `$tags` are resolved by name, independent of argument slot. Titles, descriptions, icons, styles, and layout settings remain visual context. Unsupported pinned Mermaid features (sprite references, tags/custom stereotypes, links, and legends) do not become focus targets. The C4 renderer has no native tooltip output.

### Architecture diagrams

Mermaid `architecture-beta` diagrams use the `architecture` type. Services, groups, and junctions use source-ID keys `service-<id>`, `group-<id>`, and `junction-<id>`. Connections use one-based source-order keys `connection-<number>`, independent of Mermaid's endpoint-derived SVG edge IDs. A connection's display label joins the visible endpoint labels, such as `Application → Cache` (a junction or an undeclared endpoint shows its ID); its resolved target preserves source and target IDs, ports, arrowheads, and `{group}` boundary traversal. Group focus covers its rendered boundary, title, and icon, including an empty group such as `group aa-bb(cloud)[Empty]`; service and junction focus covers their rendered node. Icons and layout metadata remain within their owning target. Mermaid 11.13.0 architecture connections have no labels or native tooltips. Distinct endpoint pairs can generate the same SVG edge ID (for example, `a_b:R --> L:c` and `a:R --> L:b_c`). Mermaid creates raw Cytoscape edge IDs as `from-to`; junctions also use their raw source IDs there, before the SVG renderer adds a `node-` prefix. Edge IDs can collide with another edge or a service, group, or junction. Keep endpoint and junction IDs unique; route parallel connections through a uniquely named junction that differs from every generated edge ID. Validation preserves source, exposes invalid sources as skipped diagnostics, and keeps other collection entries available. The pinned built-in architecture icon set renders; `align` is outside the pinned syntax. Valid non-target syntax remains in the complete render source. See [`examples/architecture/platform-topology.tour.yaml`](../examples/architecture/platform-topology.tour.yaml).

Each Mermaid fence in a Markdown diagram is an independent discovered source. A colliding Architecture fence is skipped with a diagnostic at its heading fragment while valid sibling fences and other diagram files remain available.

Deployment and cloud tours reuse these keys or the existing Flowchart source-node, `group-<id>`, and `transition-<source>-to-<target>-<label|unlabeled>` keys. Provider names and colors, icons, `classDef`/`class`, `style`, and `linkStyle` remain styling metadata, not identity. Mermaid 11.13.0 `architecture-beta` supports registered icons only and has no native tooltips; its `<-->` edge group contains two sibling arrow polygons. In Flowcharts, `<-->` renders one link path with both `marker-start` and `marker-end`; each references rendered SVG marker geometry. See the [`architecture-beta cloud tour`](../examples/architecture/cloud-deployment.tour.yaml) and the [`styled Flowchart cloud tour`](../examples/flowchart/cloud-deployment.tour.yaml).

Use case diagrams are Mermaid Flowcharts and use the `flowchart` type and keys: actors and use cases by node ID (including icon shapes such as `@{ icon: "fa:user" }`), the system boundary by `group-<id>`, and associations by `transition-<source>-to-<target>-<label|unlabeled>`. Actor icons are not separate targets. Displayed node, boundary, and flow labels drop wrapping double quotes (single quotes are kept), `<br/>`, and inline `fa:fa-*` icon tokens; focus keys are still derived from the source text, so `a -->|one<br/>two| b` keeps the key `transition-a-to-b-one-br-two`. Mermaid does not attach `click` tooltips to `@{ icon: ... }` actors. Mermaid 11.13.0 cannot render the `(-Label-)` ellipse shape. See [`examples/use-case/expense-claims.tour.yaml`](../examples/use-case/expense-claims.tour.yaml).

Data flow diagrams are Mermaid Flowcharts and use the `flowchart` type and keys: processes (`((Label))`), external entities (`[Label]`), and data stores (`[(Label)]`, or `@{ shape: lin-rect }` / `win-pane` for open rectangles) by node ID, and each flow by `transition-<source>-to-<target>-<label|unlabeled>`. See [`examples/data-flow/order-processing.tour.yaml`](../examples/data-flow/order-processing.tour.yaml).

The `focus` field is semantic, not a strict UI instruction.

The contract says which diagram elements matter for a step. The player decides how to render that meaning.

Typical UI behavior may include:

- highlighting focused nodes
- highlighting focused participants or messages
- dimming non-focused nodes
- centering the viewport
- keeping an overview when focus is empty

The specification intentionally does not mandate one rendering strategy.

## Scope of Version 1

Supported:

- Mermaid flowcharts
- Mermaid state diagrams with nested/composite states, transitions, and choice/fork/join focus keys
- Mermaid mindmaps with root and nested topic focus keys
- Mermaid Entity Relationship diagrams with entity, attribute-row, and relationship focus keys
- Mermaid sequence diagrams with addressable participants and tagged messages
- Mermaid ZenUML diagrams with source-derived actor, interaction, and named conditional/loop focus keys
- Common Mermaid Sankey diagrams with addressable node labels
- Mermaid pie charts with category-label focus keys
- Mermaid quadrant charts with point-label and `quadrant-<1-4>` focus keys
- Mermaid XY charts with series and data-point focus keys
- Mermaid Requirement diagrams with focusable requirement and element blocks plus typed traceability relations
- Mermaid Gantt charts with task, milestone, and section focus keys
- Mermaid timelines with section, period, and event focus keys
- Mermaid user journeys with section, action, and actor focus keys
- Mermaid Block diagrams with focusable blocks, nested groups, block arrows, and connectors
- Mermaid Packet diagrams with a focusable packet and named bit fields
- Mermaid Git graphs with focusable commits, merges, cherry-picks, and branches
- YAML tour files
- sequential tours
- element highlighting or other player-defined focus rendering
- inline diagram-element references in text
- empty-focus steps

Not supported:

- branching tours
- multiple diagrams in one tour
- audio narration
- conditional steps
- player-specific viewport instructions in the tour file
- Independent focus keys for sequence lifelines, activation bars, notes, untagged messages, and sequence frames
- Independent focus keys for state diagram `[*]` markers, directions, notes, and comments
- Independent focus keys for mindmap branch connectors, indentation/layout, and icon/class decoration lines
- Independent focus keys for ZenUML delimiters, anonymous blocks, lifelines, and rendering decorations
- Mermaid styles/classes and `click` tooltips as focus targets; styles and tooltips remain attached to their original rendered elements
- Stable authored Sankey link references
- Independent focus keys for pie titles and percentages
- Independent focus keys for quadrant chart titles, axes, grid lines, and unlabeled quadrants
- Independent focus keys for XY chart titles, axes, and ticks
- Independent focus keys for Requirement properties, accessibility metadata, classes/styles, comments, or Mermaid-generated SVG identifiers; requirement diagrams have no native click-tooltip syntax
- Independent focus keys for ER entity titles, row separators, comments, and styles; Mermaid 11.13 ER syntax has no native click-tooltip directive
- Independent focus keys for Gantt dependencies, axis ticks, excluded days, the today marker, and `click` links; Gantt charts have no native tooltip syntax
- Independent focus keys for the timeline axis, connectors, arrowheads, and title; timelines have no native tooltip syntax
- Independent focus keys for user journey scores, actor assignments, the axis, and the title
- Independent focus keys for Block columns, `space` cells, anonymous groups, and styles
- Independent focus keys for Packet bit numbers, rows, and row segments of one field
- Independent focus keys for Git graph tags, lanes, and connection lines

## Future Directions

Potential future features include:

- branching tours
- audio narration
- step identifiers
- multi-diagram tours
- interactive steps
- plugin extensions

These are intentionally excluded from version 1.

## Philosophy

Version 1 aims to feel like writing an explanation, not configuring a UI runtime.
Sankey diagrams support addressable nodes by raw visible label:

```mermaid
sankey-beta
Checkout,Gateway,120
Gateway,Fraud Review,20
Gateway,Settlement,100
```

- `Gateway`
- `Fraud Review`
- `Settlement`

If the same visible Sankey label appears more than once, the first source-order match wins.
