import { resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { loadResolvedTourCollection, validateDiscoveredTours } from "../src/index.js";
import {
  DISCOVERY_FIXTURE_ROOT,
  EXAMPLES_ROOT,
  CLASS_DIAGRAM_FIXTURE_TOUR_PATH,
  ZENUML_FIXTURE_TOUR_PATH,
  FIXTURE_TOUR_PATH,
  INVALID_ONLY_FIXTURE_ROOT,
  createTempDiagramDirectory,
  normalizePath,
  readCollectionEntryAt,
  restoreParserTestState
} from "./parser-test-support.js";

afterEach(restoreParserTestState);

describe("@diagram-tour/parser tour collection", () => {
  it("skips colliding Architecture sources while keeping valid sources and empty groups", async () => {
    const sourceRoot = await createTempDiagramDirectory({
      "a-valid.mmd": ["architecture-beta", "group aa-bb(cloud)[Empty]", "service aa(server)[A]", "service cc(database)[C]", "aa:R --> L:cc"].join("\n"),
      "z-invalid.mmd": ["architecture-beta", "service aa(server)[A]", "service bb(database)[B]", "aa:R --> L:bb", "aa:B --> T:bb"].join("\n")
    });
    const collection = await loadResolvedTourCollection(sourceRoot);

    expect(collection.entries.map(({ slug }) => slug)).toEqual(["a-valid"]);
    expect(collection.entries[0]?.tour.diagram.elements).toContainEqual({ id: "group-aa-bb", kind: "group", label: "Empty" });
    expect(collection.skipped).toHaveLength(1);
    expect(collection.skipped[0]).toMatchObject({
      sourcePath: "z-invalid.mmd",
      diagnostics: [{ message: expect.stringContaining("connection IDs collide") }]
    });
  });

  it("builds a one-tour collection from a single file target", async () => {
    const collection = await loadResolvedTourCollection(FIXTURE_TOUR_PATH);

    expect(collection.entries).toHaveLength(1);
    expect(collection.entries[0]).toMatchObject({
      slug: "payment-flow",
      sourcePath: "payment-flow.tour.yaml",
      title: "Payment Flow"
    });
    expect(collection.skipped).toHaveLength(0);
  });

  it("builds a one-tour collection from a single diagram file target", async () => {
    const collection = await loadResolvedTourCollection(
      resolve(EXAMPLES_ROOT, "./flowchart/checkout-payment-flow.mmd")
    );

    expect(collection.entries).toHaveLength(1);
    expect(collection.entries[0]).toMatchObject({
      slug: "checkout-payment-flow",
      sourcePath: "checkout-payment-flow.mmd",
      title: "Checkout Payment Flow",
      tour: {
        sourceKind: "generated"
      }
    });
    expect(collection.entries[0]?.tour.steps.map((step) => step.text)).toEqual([
      "Overview of Checkout Payment Flow.",
      "Focus on Client.",
      "Focus on API Gateway.",
      "Focus on Validation Service.",
      "Focus on Payment Service.",
      "Focus on Payment Provider.",
      "Focus on Response."
    ]);
    expect(collection.skipped).toHaveLength(0);
  });

  it("keeps generated flowchart fallback steps on nodes while exposing authored branch targets", async () => {
    const flowchartRoot = await createTempDiagramDirectory({
      "diagrams/decision.mmd": "flowchart TD\n  decision{Eligible?} -->|Yes| accepted[Accepted]"
    });

    const collection = await loadResolvedTourCollection(resolve(flowchartRoot, "./diagrams/decision.mmd"));
    const entry = readCollectionEntryAt(collection, 0);

    expect(entry.tour.diagram.elements.map(({ kind }) => kind)).toEqual(["node", "node", "transition"]);
    expect(entry.tour.steps.map((step) => step.text)).toEqual([
      "Overview of Decision.",
      "Focus on Eligible?.",
      "Focus on Accepted."
    ]);
    expect(entry.tour.diagram.elements.map(({ id }) => id)).toContain("transition-decision-to-accepted-yes");
  });

  it("builds generated fallback steps from a raw sequence diagram file target", async () => {
    const sequenceRoot = await createTempDiagramDirectory({
      "diagrams/order-sequence.mmd": [
        "sequenceDiagram",
        "  participant user as User",
        "  participant api as API Gateway",
        "  user->>api: [request_sent] Send request",
        "  api-->>user: Untagged response"
      ].join("\n")
    });

    const collection = await loadResolvedTourCollection(resolve(sequenceRoot, "./diagrams/order-sequence.mmd"));
    const entry = readCollectionEntryAt(collection, 0);

    expect(collection.entries).toHaveLength(1);
    expect(entry.tour.diagram.type).toBe("sequence");
    expect(entry.tour.steps.map((step) => step.text)).toEqual([
      "Overview of Order Sequence.",
      "Focus on User.",
      "Focus on API Gateway.",
      "Focus on Send request."
    ]);
    expect(entry.tour.diagram.source).toContain("user->>api: [request_sent] Send request");
  });

  it("builds generated fallback steps from a raw sankey diagram file target with unique nodes", async () => {
    const sankeyRoot = await createTempDiagramDirectory({
      "diagrams/ops-sankey.mmd": [
        "sankey-beta",
        "Checkout,Gateway,120",
        "Gateway,Fraud Review,20",
        "Gateway,Settlement,100",
        "Fraud Review,Settlement,15",
        "Settlement,Bank,115"
      ].join("\n")
    });

    const collection = await loadResolvedTourCollection(resolve(sankeyRoot, "./diagrams/ops-sankey.mmd"));
    const entry = readCollectionEntryAt(collection, 0);

    expect(collection.entries).toHaveLength(1);
    expect(entry.tour.diagram.type).toBe("sankey");
    expect(entry.tour.diagram.elements.map((element) => element.id)).toEqual([
      "Checkout",
      "Gateway",
      "Fraud Review",
      "Settlement",
      "Bank"
    ]);
    expect(entry.tour.steps.map((step) => step.text)).toEqual([
      "Overview of Ops Sankey.",
      "Focus on Checkout.",
      "Focus on Gateway.",
      "Focus on Fraud Review.",
      "Focus on Settlement.",
      "Focus on Bank."
    ]);
  });

  it("builds a one-tour collection from the flowchart addressability example", async () => {
    const collection = await loadResolvedTourCollection(
      resolve(EXAMPLES_ROOT, "./flowchart/flowchart-addressability.tour.yaml")
    );

    expect(collection.entries).toHaveLength(1);
    expect(collection.entries[0]).toMatchObject({
      slug: "flowchart-addressability",
      sourcePath: "flowchart-addressability.tour.yaml",
      title: "Flowchart Addressability"
    });
    expect(collection.entries[0]?.tour.steps.map((step) => step.text)).toEqual([
      "Inbound Intake feeds the branching Decision that controls the rest of the flow.\n",
      "This path shows common flowchart shapes, including bare endpoints like archive and metadata-shaped nodes like Done.\n",
      "The flowchart stays fully navigable in the browser while the diagram source keeps its original Mermaid annotations.\n"
    ]);
  });

  it("loads the authored sequence example with stable participant and message targets", async () => {
    const collection = await loadResolvedTourCollection(
      resolve(EXAMPLES_ROOT, "./sequence/sequence-order-sequence.tour.yaml")
    );
    const entry = readCollectionEntryAt(collection, 0);

    expect(entry.tour.sourceKind).toBe("authored");
    expect(entry.tour.diagram.type).toBe("sequence");
    expect(entry.tour.diagram.elements.map((element) => element.id)).toEqual([
      "customer",
      "checkout",
      "inventory",
      "fulfillment",
      "submit_order",
      "reserve_inventory",
      "inventory_reserved",
      "enqueue_fulfillment",
      "delivery_status",
      "inventory_rejected"
    ]);
    expect(entry.tour.steps.map((step) => step.text)).toEqual([
      "Customer starts an order with Checkout API. The note gives context without becoming a focus target.\n",
      "Submit order opens the exchange and activates Checkout API.\n",
      "Reserve inventory asks Inventory Service to reserve stock. The response inside the alt frame is a separate target.\n",
      "Enqueue fulfillment sends authorized work to Fulfillment Queue inside the opt frame.\n",
      "Report delivery status repeats while the loop frame waits for delivery acceptance.\n"
    ]);
    expect(entry.tour.diagram.source).toContain("Note over customer,checkout: The customer starts a new order");
    expect(entry.tour.diagram.source).toContain("alt Inventory is available");
    expect(entry.tour.diagram.source).toContain("[submit_order] Submit order");
  });

  it("loads the authored ZenUML example with parser-derived actor, interaction, and block targets", async () => {
    const collection = await loadResolvedTourCollection(resolve(EXAMPLES_ROOT, "./zenuml/checkout-zenuml.tour.yaml"));
    const entry = readCollectionEntryAt(collection, 0);

    expect(entry.tour.diagram.type).toBe("zenuml");
    expect(entry.tour.diagram.elements.map((element) => element.id)).toContain(
      "block-checkout-place-order-if-paid"
    );
    expect(entry.tour.diagram.elements.slice(0, 2).map((element) => element.id)).toEqual(["actor-customer", "actor-checkout"]);
    expect(entry.tour.steps[4]?.focus.map((element) => element.id)).toEqual([
      "interaction-checkout-place-order-if-paid-warehouse-ship",
      "interaction-checkout-place-order-if-paid-return-receipt"
    ]);
  });

  it("builds generated fallback steps from a raw class diagram file target", async () => {
    const classRoot = await createTempDiagramDirectory({
      "models/animal-hierarchy.mmd": [
        "classDiagram",
        "  class Animal {",
        "    +String name",
        "    +void speak()",
        "  }",
        "  class Duck {",
        "    +void quack()",
        "  }",
        "  Animal <|-- Duck"
      ].join("\n")
    });

    const collection = await loadResolvedTourCollection(resolve(classRoot, "./models/animal-hierarchy.mmd"));
    const entry = readCollectionEntryAt(collection, 0);

    expect(entry.tour.diagram.type).toBe("classDiagram");
    expect(entry.tour.diagram.elements.map((element) => element.id)).toEqual([
      "Animal",
      "Animal.name",
      "Animal.speak",
      "Duck",
      "Duck.quack"
    ]);
    expect(entry.tour.steps.map((step) => step.text)).toEqual([
      "Overview of Animal Hierarchy.",
      "Focus on Animal.",
      "Focus on +String name.",
      "Focus on +void speak().",
      "Focus on Duck.",
      "Focus on +void quack()."
    ]);
  });

  it("loads the real class diagram fixture pair from the web-player fixtures", async () => {
    const collection = await loadResolvedTourCollection(
      CLASS_DIAGRAM_FIXTURE_TOUR_PATH
    );

    expect(collection.entries).toHaveLength(1);
    expect(collection.entries[0]).toMatchObject({
      slug: "class-diagram",
      title: "Class Tour",
      tour: {
        diagram: {
          type: "classDiagram"
        },
        sourceKind: "authored"
      }
    });
    expect(collection.entries[0]?.tour.steps[0]?.focus.map((element) => element.id)).toEqual([
      "Animal",
      "Animal.name"
    ]);
  });

  it("loads the realistic ZenUML fixture pair from the web-player fixtures", async () => {
    const collection = await loadResolvedTourCollection(ZENUML_FIXTURE_TOUR_PATH);
    const entry = readCollectionEntryAt(collection, 0);

    expect(entry.tour.diagram.type).toBe("zenuml");
    expect(entry.tour.diagram.source).toContain("return receipt");
    expect(entry.tour.steps.at(0)!.focus.map((element) => element.id)).toEqual(["actor-customer", "actor-ui"]);
    expect(entry.tour.steps.at(4)!.focus[0]!.id).toBe(
      "block-while-cart-has-items-order-service-submit-if-inventory-available"
    );
  });

  it("discovers matching .tour.yaml files from a directory target", async () => {
    const collection = await loadResolvedTourCollection(DISCOVERY_FIXTURE_ROOT);

    expect(collection.entries.map((entry) => entry.slug)).toEqual([
      "alpha-tour/alpha",
      "invalid-tour/invalid",
      "nested/beta-tour/beta"
    ]);
    expect(collection.skipped).toHaveLength(1);
    expect(collection.skipped[0]).toMatchObject({
      diagnostics: [
        {
          code: null,
          location: { column: 9, line: 7 },
          message: expect.stringContaining('Step 1 focuses "missing_node", which is not in')
        },
        {
          code: null,
          location: { column: 11, line: 8 },
          message: expect.stringContaining('Step 1 mentions "{{missing_node}}", which is not in')
        }
      ],
      sourceId: normalizePath(resolve(DISCOVERY_FIXTURE_ROOT, "./invalid-tour/invalid.tour.yaml")),
      sourcePath: "invalid-tour/invalid.tour.yaml"
    });
  });

  it("discovers generated fallback tours from standalone mermaid files", async () => {
    const fallbackRoot = await createTempDiagramDirectory({
      "payments/refund.mmd": "flowchart LR\n  customer[Customer] --> receipt[Receipt]",
      "ops/release.mermaid": "flowchart LR\n  build[Build] --> deploy[Deploy]",
      "ops/--release-candidate.mmd": "flowchart LR\n  build[Build] --> approve[Approve]"
    });

    const collection = await loadResolvedTourCollection(fallbackRoot);
    const releaseEntry = readCollectionEntryAt(collection, 1);

    expect(collection.entries.map((entry) => entry.slug)).toEqual([
      "ops/--release-candidate",
      "ops/release",
      "payments/refund"
    ]);
    expect(collection.entries.map((entry) => entry.tour.sourceKind)).toEqual([
      "generated",
      "generated",
      "generated"
    ]);
    expect(releaseEntry.tour.steps).toHaveLength(3);
    expect(releaseEntry.tour.steps[0]).toEqual({
      focus: [],
      index: 1,
      text: "Overview of Release."
    });
    expect(readCollectionEntryAt(collection, 0).tour.title).toBe("Release Candidate");
    expect(collection.skipped).toEqual([]);
  });

  it("ignores unsupported files while discovering a directory", async () => {
    const fallbackRoot = await createTempDiagramDirectory({
      "payments/refund.mmd": "flowchart LR\n  customer[Customer] --> receipt[Receipt]",
      "payments/notes.txt": "not a diagram"
    });

    const collection = await loadResolvedTourCollection(fallbackRoot);

    expect(collection.entries.map((entry) => entry.slug)).toEqual(["payments/refund"]);
  });

  it("ignores dependency directories while discovering a directory", async () => {
    const discoveryRoot = await createTempDiagramDirectory({
      "valid.mmd": "flowchart LR\n  start[Start] --> finish[Finish]",
      "node_modules/mermaid/README.md": "```mermaid\nflowchart LR\n  dependency --> docs\n```"
    });

    const collection = await loadResolvedTourCollection(discoveryRoot);

    expect(collection.entries.map((entry) => entry.slug)).toEqual(["valid"]);
  });

  it("shows authored tours and generated fallback tours together while hiding duplicates", async () => {
    const mixedRoot = await createTempDiagramDirectory({
      "payment-flow/payment-flow.mmd": "flowchart LR\n  api_gateway[API Gateway]",
      "payment-flow/payment-flow.tour.yaml": [
        "version: 1",
        "title: Payment Flow",
        "diagram: ./payment-flow.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - api_gateway",
        "    text: >",
        "      Focus on {{api_gateway}}."
      ].join("\n"),
      "refund-flow/refund-flow.mmd": "flowchart LR\n  refund_service[Refund Service]"
    });

    const collection = await loadResolvedTourCollection(mixedRoot);

    expect(collection.entries.map((entry) => `${entry.slug}:${entry.tour.sourceKind}`)).toEqual([
      "payment-flow:authored",
      "refund-flow:generated"
    ]);
  });

  it("keeps generated markdown blocks that are not owned by an authored markdown tour", async () => {
    const mixedRoot = await createTempDiagramDirectory({
      "docs/checklist.md": [
        "# Overview",
        "",
        "```mermaid",
        "flowchart TD",
        "  start[Start] --> review[Review]",
        "```",
        "",
        "# Details",
        "",
        "```mermaid",
        "flowchart TD",
        "  detail[Detail] --> done[Done]",
        "```"
      ].join("\n"),
      "docs/checklist.tour.yaml": [
        "version: 1",
        "title: Markdown Tour",
        "diagram: ./checklist.md#details",
        "",
        "steps:",
        "  - focus:",
        "      - detail",
        "    text: >",
        "      Focus on {{detail}}."
      ].join("\n")
    });

    const collection = await loadResolvedTourCollection(mixedRoot);

    expect(collection.entries.map((entry) => `${entry.slug}:${entry.tour.sourceKind}`)).toEqual([
      "docs/checklist:authored",
      "docs/checklist/overview:generated"
    ]);
  });

  it("falls back to a generic title when a diagram filename has no usable words", async () => {
    const fallbackRoot = await createTempDiagramDirectory({
      "--.mmd": "flowchart LR\n  start[Start] --> finish[Finish]"
    });

    const collection = await loadResolvedTourCollection(fallbackRoot);
    const entry = readCollectionEntryAt(collection, 0);

    expect(entry.tour.title).toBe("Diagram");
    expect(entry.tour.steps[0]?.text).toBe("Overview of Diagram.");
  });

  it("keeps skipped authored tour errors while still generating a fallback from the diagram", async () => {
    const collection = await loadResolvedTourCollection(INVALID_ONLY_FIXTURE_ROOT);

    expect(collection.entries.map((entry) => `${entry.slug}:${entry.tour.sourceKind}`)).toEqual([
      "broken:generated"
    ]);
    expect(collection.skipped).toHaveLength(1);
    expect(collection.skipped[0]?.sourcePath).toBe("broken.tour.yaml");
    expect(collection.skipped[0]?.diagnostics).toHaveLength(2);
  });

  it("validates discovered authored tours under a directory", async () => {
    const result = await validateDiscoveredTours(DISCOVERY_FIXTURE_ROOT);

    expect(result.valid).toEqual(["alpha-tour/alpha.tour.yaml", "nested/beta-tour/beta.tour.yaml"]);
    expect(result.invalid).toHaveLength(1);
    expect(result.invalid[0]).toMatchObject({
      diagnostics: [
        expect.objectContaining({
          message: expect.stringContaining('Step 1 focuses "missing_node", which is not in')
        }),
        expect.objectContaining({
          message: expect.stringContaining('Step 1 mentions "{{missing_node}}", which is not in')
        })
      ],
      sourcePath: "invalid-tour/invalid.tour.yaml"
    });
  });

  it("keeps invalid authored tours visible even when none validate", async () => {
    const result = await validateDiscoveredTours(INVALID_ONLY_FIXTURE_ROOT);

    expect(result.valid).toEqual([]);
    expect(result.invalid).toHaveLength(1);
    expect(result.invalid[0]).toMatchObject({
      diagnostics: [
        expect.objectContaining({
          message: expect.stringContaining('Step 1 focuses "ghost", which is not in')
        }),
        expect.objectContaining({
          message: expect.stringContaining('Step 1 mentions "{{ghost}}", which is not in')
        })
      ],
      sourcePath: "broken.tour.yaml"
    });
  });

  it("returns no authored tours for a directory with only raw diagrams", async () => {
    const fallbackRoot = await createTempDiagramDirectory({
      "payments/refund.mmd": "flowchart LR\n  customer[Customer] --> receipt[Receipt]"
    });
    const result = await validateDiscoveredTours(fallbackRoot);

    expect(result).toEqual({
      invalid: [],
      valid: []
    });
  });

  it("validates a single authored tour file target", async () => {
    const result = await validateDiscoveredTours(FIXTURE_TOUR_PATH);

    expect(result).toEqual({
      invalid: [],
      valid: ["payment-flow.tour.yaml"]
    });
  });

  it("returns no authored tours for a non-tour single-file target", async () => {
    const result = await validateDiscoveredTours(resolve(EXAMPLES_ROOT, "./flowchart/checkout-payment-flow.mmd"));

    expect(result).toEqual({
      invalid: [],
      valid: []
    });
  });

  it("fails when a single-file target is invalid", async () => {
    const invalidFilePath = resolve(DISCOVERY_FIXTURE_ROOT, "./invalid-tour/invalid.tour.yaml");

    await expect(loadResolvedTourCollection(invalidFilePath)).rejects.toThrow(
      `Tour "${normalizePath(invalidFilePath)}": Step 1 focuses "missing_node", which is not in`
    );
  });

  it("can preserve an invalid single-file target for build continuation", async () => {
    const invalidFilePath = resolve(DISCOVERY_FIXTURE_ROOT, "./invalid-tour/invalid.tour.yaml");
    const collection = await loadResolvedTourCollection(invalidFilePath, { allowEmpty: true });

    expect(collection.entries).toEqual([]);
    expect(collection.skipped).toHaveLength(1);
  });

  it("can preserve an empty discovery result for build continuation", async () => {
    const emptyRoot = await createTempDiagramDirectory({});

    await expect(loadResolvedTourCollection(emptyRoot, { allowEmpty: true })).resolves.toEqual({ entries: [], skipped: [] });
  });

  it("skips a broken diagram without losing the others", async () => {
    const root = await createTempDiagramDirectory({
      "good.mmd": "flowchart LR\n  a[A] --> b[B]",
      "seq.mmd": "sequenceDiagram\n  participant a as A\n  a->>a: [a] Same id"
    });
    const collection = await loadResolvedTourCollection(root);

    expect(collection.entries.map((entry) => entry.slug)).toEqual(["good"]);
    expect(collection.skipped).toMatchObject([
      { diagnostics: [{ message: 'diagram contains duplicate Mermaid sequence id "a"' }], sourcePath: "seq.mmd" }
    ]);
  });

  it("fails when discovery finds no valid tours or diagrams", async () => {
    const emptyRoot = await createTempDiagramDirectory({});

    await expect(loadResolvedTourCollection(emptyRoot)).rejects.toThrow(
      `No valid tours or diagrams were discovered in source target "${normalizePath(emptyRoot)}".`
    );
  });

  it("uses the parent directory name as the slug when the file stem matches that directory", async () => {
    const collection = await loadResolvedTourCollection(EXAMPLES_ROOT);

    expect(collection.entries.map((entry) => entry.slug)).toEqual([
      "architecture/cloud-deployment",
      "architecture/platform-topology",
      "block/card-payment-hub",
      "c4/platform-context",
      "class-diagram/dom-injection-api",
      "data-flow/order-processing",
      "decision-tree/eligibility-flowchart",
      "decision-tree/eligibility-mindmap",
      "entity-relationship/hospital-records",
      "entity-relationship/order-fulfillment",
      "flowchart/airport-operations",
      "flowchart/checkout-payment-flow",
      "flowchart/cloud-deployment",
      "flowchart/component-platform",
      "flowchart/flowchart-addressability",
      "flowchart/payments-platform-overview",
      "gantt/data-center-migration",
      "git-graph/mobile-release",
      "journey/business-account-opening",
      "mindmap/release-plan",
      "packet/smart-meter-frame",
      "pie/cloud-spend",
      "quadrant/platform-backlog",
      "requirement/payment-security-requirements",
      "sankey/sankey-ops-review",
      "sequence/buying-a-house",
      "sequence/claims-intake",
      "sequence/sequence-order-sequence",
      "state/review-lifecycle",
      "timeline/open-banking-rollout",
      "use-case/expense-claims",
      "xychart/support-response",
      "zenuml/checkout-zenuml"
    ]);
  });
});
