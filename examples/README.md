# Examples

The public example library is intentionally minimal and canonical.

Visible public set:

- `block/card-payment-hub.*` for a block diagram with nested groups, a block arrow, and labeled connectors
- `class-diagram/dom-injection-api.*` for a class diagram example that mixes extension injection, scraping, API transport, inheritance, composition, statics, and unsafe fields
- `entity-relationship/hospital-records.*` for a very large entity relationship diagram with 40 tables
- `flowchart/airport-operations.*` for a very large flowchart that needs zoom and panning, with 12 groups that link across the whole canvas
- `flowchart/checkout-payment-flow.*` for a small authored flowchart
- `data-flow/order-processing.*` for a data flow diagram with processes, external entities, and data stores
- `use-case/expense-claims.*` for a use case diagram with actors, use cases, and a system boundary
- `flowchart/flowchart-addressability.*` for a flowchart example with common shapes, bare endpoints, and a tooltip annotation
- `flowchart/payments-platform-overview.*` for a large authored interactive demo
- `git-graph/mobile-release.*` for a git graph with branches, tags, a revert, a cherry-pick, and merges
- `packet/smart-meter-frame.*` for a packet diagram with grouped, narrow, and multi-row fields
- `sequence/buying-a-house.*` for a very long sequence diagram with 14 participants
- `sequence/claims-intake.*` for a realistic authored sequence diagram with alt, opt, and loop frames
- `sequence/sequence-order-sequence.*` for a small authored sequence diagram
- `zenuml/checkout-zenuml.*` for an authored ZenUML interaction tour
- `gantt/data-center-migration.*` for a project schedule with dependencies, milestones, and critical, active, and done tasks
- `timeline/open-banking-rollout.*` for a sectioned timeline with several events per period
- `journey/business-account-opening.*` for a user journey with scores and three actors
- `sankey/sankey-ops-review.*` for an authored Sankey that follows a candidate interview pipeline through offers
- `pie/cloud-spend.*` for an authored pie chart that walks a cost review, including a slice too thin to draw
- `quadrant/platform-backlog.*` for an authored quadrant chart that sorts a backlog by effort and value
- `xychart/support-response.*` for an authored XY chart that compares one bar series with two line series

Every public example keeps a matching `.mmd` and `.tour.yaml` pair.

Focused preview:

```bash
DIAGRAM_TOUR_SOURCE_TARGET=./examples/flowchart/payments-platform-overview.tour.yaml bun run dev
```

PowerShell:

```powershell
$env:DIAGRAM_TOUR_SOURCE_TARGET = "./examples/flowchart/payments-platform-overview.tour.yaml"
bun run dev
```
