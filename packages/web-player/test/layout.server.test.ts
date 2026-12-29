import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import type { ResolvedDiagramTourCollection } from "@diagram-tour/core";
import { join, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { load } from "../src/routes/+layout.server";
import type { SourceTargetInfo } from "../src/lib/source-target";

const ORIGINAL_TARGET = process.env.DIAGRAM_TOUR_SOURCE_TARGET;
const ORIGINAL_STATIC_OUT = process.env.DIAGRAM_TOUR_STATIC_OUT;
const ORIGINAL_STATIC_DATA = process.env.DIAGRAM_TOUR_STATIC_DATA;
const EXAMPLES_ROOT = resolve(process.cwd(), "../../examples");

afterEach(() => {
  if (ORIGINAL_TARGET === undefined) {
    delete process.env.DIAGRAM_TOUR_SOURCE_TARGET;
  } else {
    process.env.DIAGRAM_TOUR_SOURCE_TARGET = ORIGINAL_TARGET;
  }

  restoreEnvironment("DIAGRAM_TOUR_STATIC_OUT", ORIGINAL_STATIC_OUT);
  restoreEnvironment("DIAGRAM_TOUR_STATIC_DATA", ORIGINAL_STATIC_DATA);
});

describe("+layout.server", () => {
  it("loads a collection from the configured source target", async () => {
    const result = await loadExamplesCollection();

    expect(result.collection.entries.map((entry) => entry.slug)).toEqual([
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
    expect(result.collection.skipped).toHaveLength(0);
    expect(result.sourceTarget).toEqual({
      kind: "directory",
      label: "examples",
      path: EXAMPLES_ROOT
    });
  });

  it("loads the expanded examples set with only valid tours", async () => {
    const result = await loadExamplesCollection();

    expect(result.collection.entries.map((entry) => entry.title)).toEqual([
      "Clinic bookings across two data centres",
      "Selling out a stadium in ten minutes",
      "Card payment hub",
      "Where is my parcel?",
      "Browser Extension Data Pipeline",
      "E-commerce order processing data flow",
      "Who gets an emergency flood grant",
      "Refunds for late trains",
      "Everything a hospital has to remember",
      "Order Fulfillment Data Model",
      "A day at the airport",
      "Payment Flow",
      "Exam results day on Azure",
      "What happens to an uploaded photo",
      "Flowchart Addressability",
      "Payments Platform Overview",
      "Data center migration plan",
      "Mobile app release",
      "Opening a business account",
      "Planning a museum audio guide",
      "Smart meter reading frame",
      "Where the cloud bill goes",
      "What the platform team builds next",
      "Proving that every payment was approved",
      "Interview Offers Pipeline",
      "Buying a house, from budget to keys",
      "Claims Intake Sequence",
      "Order Sequence",
      "How a press statement gets published",
      "Open banking rollout",
      "Expense claims use cases",
      "How support got its response time back",
      "Checkout that never oversells"
    ]);
    expect(result.collection.skipped).toEqual([]);
    expect(result.sourceTarget.kind).toBe("directory");
  });

  it("keeps the last tours while the source target is missing", async () => {
    const root = await mkdtemp(join(tmpdir(), "diagram-tours-missing-"));
    await writeFile(join(root, "flow.mmd"), "flowchart LR\n  a[A] --> b[B]\n");
    process.env.DIAGRAM_TOUR_SOURCE_TARGET = root;
    await load({} as never);
    await rm(root, { recursive: true });

    await expect(load({} as never)).resolves.toMatchObject({
      collection: { entries: [{ slug: "flow" }] },
      sourceVersion: ""
    });
  });

  it("loads the payments platform example as the large interactive tour", async () => {
    const entry = await loadExampleEntry("flowchart/payments-platform-overview");

    expectPaymentsPlatformExample(entry);
  });

  it("loads the authored sequence example with participant and message focus", async () => {
    const entry = await loadExampleEntry("sequence/sequence-order-sequence");

    expectOrderSequenceExample(entry);
  });

  it("loads the claims intake example with participant and message focus", async () => {
    const entry = await loadExampleEntry("sequence/claims-intake");
    const steps = readSteps(entry);

    expect(entry?.tour.diagram.type).toBe("sequence");
    expect(steps).toHaveLength(3);
    expect(readPrimaryFocusIds(steps)).toEqual(["customer", "fraud", "status_update"]);
  });

  it("loads the authored mindmap example with root and nested-topic focus", async () => {
    const entry = await loadExampleEntry("mindmap/release-plan");
    const steps = readSteps(entry);

    expect(entry?.tour.diagram.type).toBe("mindmap");
    expect(steps).toHaveLength(8);
    expect(readPrimaryFocusIds(steps)).toEqual([
      "plan",
      "research",
      "dropoff",
      "scope",
      "languages",
      "later",
      "launch",
      "measure"
    ]);
    expect(steps[1]?.focus.map(({ id }) => id)).toEqual(["research", "mindmap-plan-research-interviews"]);
  });

  it("loads the authored ER example with entity, attribute, and relationship focus", async () => {
    const entry = await loadExampleEntry("entity-relationship/order-fulfillment");
    expectErExample(entry);
  });

  it("describes file targets for direct author preview", async () => {
    const target = resolve(process.cwd(), "../../examples/flowchart/checkout-payment-flow.tour.yaml");
    process.env.DIAGRAM_TOUR_SOURCE_TARGET = target;

    const result = (await load({} as never)) as {
      collection: ResolvedDiagramTourCollection;
      sourceTarget: SourceTargetInfo;
    };

    expect(result.collection.entries).toHaveLength(1);
    expect(result.collection.entries[0]?.slug).toBe("checkout-payment-flow");
    expect(result.sourceTarget).toEqual({
      kind: "file",
      label: "checkout-payment-flow.tour.yaml",
      path: target
    });
  });

  it("loads a generated fallback collection from a diagram file target", async () => {
    const target = resolve(process.cwd(), "../../examples/flowchart/checkout-payment-flow.mmd");
    const result = await loadForTarget(target);

    expectGeneratedDiagramPreview(result, target);
  });

  it("loads multiple generated entries from a markdown file target", async () => {
    const target = await createTempMarkdownTarget([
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
    ].join("\n"));
    const result = await loadForTarget(target);

    expect(result.collection.entries.map((entry) => entry.slug)).toEqual([
      "markdown-preview/overview",
      "markdown-preview/details"
    ]);
    expect(result.collection.entries.map((entry) => entry.title)).toEqual(["Overview", "Details"]);
    expect(result.sourceTarget.label).toBe("markdown-preview.md");
  });

  it("loads an authored markdown fragment target through the layout", async () => {
    const directory = await mkdtemp(join(tmpdir(), "diagram-tour-layout-server-"));
    const markdownPath = join(directory, "checklist.md");
    const tourPath = join(directory, "checklist.tour.yaml");

    await writeFile(
      markdownPath,
      [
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
      ].join("\n")
    );
    await writeFile(
      tourPath,
      [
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
    );

    const result = await loadForTarget(tourPath);

    expect(result.collection.entries).toHaveLength(1);
    expect(result.collection.entries[0]?.tour.diagram.path).toBe("./checklist.md#details");
    expect(result.collection.entries[0]?.tour.diagram.source).toBe(
      "flowchart TD\n  detail[Detail] --> done[Done]"
    );
  });

  it("loads the static payload during static player generation", async () => {
    const directory = await mkdtemp(join(tmpdir(), "diagram-tour-static-layout-"));
    const payloadPath = join(directory, "tours-data.json");

    await writeFile(payloadPath, JSON.stringify({ version: 1, collection: resolvedCollection() }));
    process.env.DIAGRAM_TOUR_STATIC_OUT = directory;
    process.env.DIAGRAM_TOUR_STATIC_DATA = payloadPath;
    process.env.DIAGRAM_TOUR_SOURCE_TARGET = EXAMPLES_ROOT;

    const result = await load({} as never) as {
      collection: ResolvedDiagramTourCollection;
      sourceTarget: SourceTargetInfo;
    };

    expect(result.collection.entries).toEqual([]);
    expect(result.sourceTarget.kind).toBe("directory");
  });
});

function restoreEnvironment(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

function resolvedCollection(): ResolvedDiagramTourCollection {
  return { entries: [], skipped: [] };
}

async function loadExamplesCollection(): Promise<{
  collection: ResolvedDiagramTourCollection;
  sourceTarget: SourceTargetInfo;
}> {
  process.env.DIAGRAM_TOUR_SOURCE_TARGET = EXAMPLES_ROOT;

  return (await load({} as never)) as {
    collection: ResolvedDiagramTourCollection;
    sourceTarget: SourceTargetInfo;
  };
}

async function loadForTarget(target: string): Promise<{
  collection: ResolvedDiagramTourCollection;
  sourceTarget: SourceTargetInfo;
}> {
  process.env.DIAGRAM_TOUR_SOURCE_TARGET = target;

  return (await load({} as never)) as {
    collection: ResolvedDiagramTourCollection;
    sourceTarget: SourceTargetInfo;
  };
}

async function createTempMarkdownTarget(source: string): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "diagram-tour-layout-server-"));
  const target = join(directory, "markdown-preview.md");

  await writeFile(target, source);

  return target;
}

async function loadExampleEntry(slug: string) {
  return (await loadExamplesCollection()).collection.entries.find((item) => item.slug === slug);
}

function expectErExample(entry: ResolvedDiagramTourCollection["entries"][number] | undefined): void {
  const tour = readTour(entry);
  const elements = tour.diagram.elements;

  expect(tour.diagram.type).toBe("erDiagram");
  expect(readElementIds(elements, "node")).toContain("CUSTOMER");
  expect(readElementIds(elements, "attribute")).toContain("attribute-customer-customer-id");
  expect(readElementIds(elements, "relationship")).toContain(
    "relationship-sales-order-to-order-line-contains-one-identifying-one-or-more"
  );
}

function readElementIds(
  elements: ResolvedDiagramTourCollection["entries"][number]["tour"]["diagram"]["elements"],
  kind: string
): string[] {
  return elements.filter((element) => element.kind === kind).map(({ id }) => id);
}

function expectPaymentsPlatformExample(
  entry: ResolvedDiagramTourCollection["entries"][number] | undefined
): void {
  const steps = readSteps(entry);

  expect(readTitle(entry)).toBe("Payments Platform Overview");
  expect(readNodeCount(entry)).toBeGreaterThanOrEqual(25);
  expect(steps).toHaveLength(6);
  expect(readFocusLength(steps, 0)).toBe(1);
  expect(readFocusLength(steps, 2)).toBe(3);
  expect(readFocusLength(steps, 4)).toBe(4);
  expect(steps[5]?.focus).toEqual([]);
}

function expectOrderSequenceExample(
  entry: ResolvedDiagramTourCollection["entries"][number] | undefined
): void {
  const steps = readSteps(entry);

  expect(readTitle(entry)).toBe("Order Sequence");
  expect(entry?.tour.diagram.type).toBe("sequence");
  expect(steps).toHaveLength(5);
  expect(readPrimaryFocusIds(steps)).toEqual([
    "customer",
    "submit_order",
    "reserve_inventory",
    "enqueue_fulfillment",
    "delivery_status"
  ]);
}

function readSteps(
  entry: ResolvedDiagramTourCollection["entries"][number] | undefined
) {
  return readTour(entry).steps;
}

function readTour(
  entry: ResolvedDiagramTourCollection["entries"][number] | undefined
) {
  expect(entry).toBeDefined();

  return entry!.tour;
}

function readFocusLength(
  steps: ResolvedDiagramTourCollection["entries"][number]["tour"]["steps"],
  index: number
): number {
  return steps[index]?.focus.length ?? 0;
}

function readPrimaryFocusIds(
  steps: ResolvedDiagramTourCollection["entries"][number]["tour"]["steps"]
): Array<string | undefined> {
  return steps.map((step) => step.focus[0]?.id);
}

function readTitle(
  entry: ResolvedDiagramTourCollection["entries"][number] | undefined
): string | undefined {
  return entry?.tour.title;
}

function readNodeCount(
  entry: ResolvedDiagramTourCollection["entries"][number] | undefined
): number {
  return entry?.tour.diagram.elements.length ?? 0;
}

function expectGeneratedDiagramPreview(
  result: {
    collection: ResolvedDiagramTourCollection;
    sourceTarget: SourceTargetInfo;
  },
  target: string
): void {
  const entry = result.collection.entries[0];

  expect(result.collection.entries).toHaveLength(1);
  expect(entry).toBeDefined();
    expect(entry!.slug).toBe("checkout-payment-flow");
  expect(entry!.tour.sourceKind).toBe("generated");
  expect(entry!.tour.steps[0]!.text).toBe("Overview of Checkout Payment Flow.");
  expect(result.sourceTarget).toEqual({
    kind: "file",
    label: "checkout-payment-flow.mmd",
    path: target
  });
}
