import { afterEach, describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { loadResolvedTour } from "../src/authored-tour-loader.js";

import {
  createDiagramModel,
  createElementIndex,
  createGeneratedSteps,
  resolveLoadedTour
} from "../src/diagram-model.js";
import { createTourContext } from "../src/tour-context.js";
import { restoreParserTestState } from "./parser-test-support.js";

afterEach(restoreParserTestState);

describe("@diagram-tour/parser diagram model", () => {
  it("extracts unique flowchart nodes in source order", () => {
    const model = createDiagramModel(
      [
        "flowchart LR",
        "  api_gateway[API Gateway] --> payment_service[Payment Service]",
        "  api_gateway --> response[Response]"
      ].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.type).toBe("flowchart");
    expect(model.elements.filter(({ kind }) => kind === "node")).toEqual([
        { id: "api_gateway", kind: "node", label: "API Gateway" },
        { id: "payment_service", kind: "node", label: "Payment Service" },
        { id: "response", kind: "node", label: "Response" }
    ]);
    expect(model.elements.filter(({ kind }) => kind === "transition")).toHaveLength(2);
  });

  it("extracts flowchart nodes from common shapes and metadata syntax", () => {
    const model = createDiagramModel(
      [
        "flowchart LR",
        "  start(Start) --> decision{Decision}",
        "  decision --> cache[(Cache)]",
        "  cache --> worker((Worker))",
        "  worker --> stadium([Stadium])",
        "  stadium --> subroutine[[Subroutine]]",
        "  subroutine --> hexagon{{Hexagon}}",
        "  hexagon --> trapezoid[/Trapezoid\\]",
        "  trapezoid --> parallelogram[\\Parallelogram/]",
        "  metadata@{ shape: rect, label: Metadata Node }"
      ].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.type).toBe("flowchart");
    expect(model.elements.filter(({ kind }) => kind === "node")).toEqual([
        { id: "start", kind: "node", label: "Start" },
        { id: "decision", kind: "node", label: "Decision" },
        { id: "cache", kind: "node", label: "Cache" },
        { id: "worker", kind: "node", label: "Worker" },
        { id: "stadium", kind: "node", label: "Stadium" },
        { id: "subroutine", kind: "node", label: "Subroutine" },
        { id: "hexagon", kind: "node", label: "Hexagon" },
        { id: "trapezoid", kind: "node", label: "Trapezoid" },
        { id: "parallelogram", kind: "node", label: "Parallelogram" },
        { id: "metadata", kind: "node", label: "Metadata Node" }
    ]);
    expect(model.elements.filter(({ kind }) => kind === "transition")).toHaveLength(8);
    expect(model.renderSource).toContain("metadata@{ shape: rect, label: Metadata Node }");
  });

  it("extracts flowchart nodes from a full addressability sample with clickable annotations", () => {
    const model = createDiagramModel(
      [
        "flowchart LR",
        "  intake[Inbound Intake] --> decision{Decision}",
        "  decision -- Approved --> archive",
        "  decision -- Review --> manual_review[/Manual Review\\]",
        "  manual_review --> queue[(Review Queue)]",
        "  queue --> worker((Worker))",
        '  worker --> done@{ shape: rect, label: "Done" }',
        '  click decision "https://example.com/decision" "Decision rule details"'
      ].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.elements.filter(({ kind }) => kind === "node")).toEqual([
      { id: "intake", kind: "node", label: "Inbound Intake" },
      { id: "decision", kind: "node", label: "Decision" },
      { id: "archive", kind: "node", label: "archive" },
      { id: "manual_review", kind: "node", label: "Manual Review" },
      { id: "queue", kind: "node", label: "Review Queue" },
      { id: "worker", kind: "node", label: "Worker" },
      { id: "done", kind: "node", label: "Done" }
    ]);
    expect(model.elements.filter(({ kind }) => kind === "transition").map(({ id }) => id)).toEqual([
      "transition-intake-to-decision-unlabeled",
      "transition-decision-to-archive-approved",
      "transition-decision-to-manual_review-review",
      "transition-manual_review-to-queue-unlabeled",
      "transition-queue-to-worker-unlabeled",
      "transition-worker-to-done-unlabeled"
    ]);
  });

  it("extracts bare flowchart link endpoints with id fallback labels", () => {
    const model = createDiagramModel(
      ["flowchart LR", "  source --> target", "  target -- Approved --> archive"].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.elements.filter(({ kind }) => kind === "node")).toEqual([
      { id: "source", kind: "node", label: "source" },
      { id: "target", kind: "node", label: "target" },
      { id: "archive", kind: "node", label: "archive" }
    ]);
    expect(model.elements.filter(({ kind }) => kind === "transition")).toMatchObject([
      { id: "transition-source-to-target-unlabeled", label: "source → target", renderOrder: 0 },
      { id: "transition-target-to-archive-approved", label: "target → archive: Approved", renderOrder: 1 }
    ]);
  });

  it("extracts nested source-ID and derived flowchart group keys", () => {
    const model = createDiagramModel([
      "flowchart TB",
      "  subgraph platform[Platform]",
      "    subgraph \"Shared Services\"",
      "      api[Service] --> database[(Database)]",
      "    end",
      "    subgraph \"Shared Services\"",
      "      worker[Service]",
      "    end",
      "  end"
    ].join("\n"), createTourContext("/tmp/component.mmd"));

    expect(model.elements.filter(({ kind }) => kind === "group")).toEqual([
      { id: "group-platform", kind: "group", label: "Platform", renderId: "platform", renderOrder: 0, renderMemberIds: ["api", "database", "worker"] },
      { id: "group-platform-shared-services", kind: "group", label: "Shared Services", renderOrder: 1, renderMemberIds: ["api", "database"] },
      { id: "group-platform-shared-services-2", kind: "group", label: "Shared Services", renderOrder: 2, renderMemberIds: ["worker"] }
    ]);
    expect(model.elements.filter(({ kind }) => kind === "node").map(({ id }) => id)).toEqual([
      "api", "database", "worker"
    ]);
  });

  it("uses a stable fallback key when a title contains no letters or numbers", () => {
    const model = createDiagramModel('flowchart TB\n  subgraph "!!!"\n  end', createTourContext("/tmp/component.mmd"));

    expect(model.elements.find(({ kind }) => kind === "group")).toMatchObject({
      id: "group-group",
      kind: "group",
      label: "!!!"
    });
  });

  it("makes every expanded unlabeled connector focusable with stable collision suffixes", () => {
    const model = createDiagramModel([
      "flowchart LR",
      "  a --> b & c",
      "  a --> b"
    ].join("\n"), createTourContext("/tmp/component.mmd"));

    expect(model.elements.filter(({ kind }) => kind === "transition").map(({ id, renderOrder, renderSourceId, renderTargetId }) => ({
      id, renderOrder, renderSourceId, renderTargetId
    }))).toEqual([
      { id: "transition-a-to-b-unlabeled", renderOrder: 0, renderSourceId: "a", renderTargetId: "b" },
      { id: "transition-a-to-c-unlabeled", renderOrder: 1, renderSourceId: "a", renderTargetId: "c" },
      { id: "transition-a-to-b-unlabeled-2", renderOrder: 2, renderSourceId: "a", renderTargetId: "b" }
    ]);
  });

  it("preserves labeled transition keys when an earlier unlabeled link has the same base", () => {
    const model = createDiagramModel([
      "flowchart LR",
      "  a --> b",
      "  a -->|Unlabeled| b"
    ].join("\n"), createTourContext("/tmp/component.mmd"));

    expect(model.elements.filter(({ kind }) => kind === "transition").map(({ id }) => id)).toEqual([
      "transition-a-to-b-unlabeled-2", "transition-a-to-b-unlabeled"
    ]);
  });

  it("parses title-only and underscore titles with inline semicolon statements and unique keys", () => {
    const model = createDiagramModel([
      "flowchart LR",
      "subgraph Region One; A --> B; end",
      "subgraph under_score; B --> C; end",
      "subgraph Region One-2",
      "end",
      "subgraph Region One",
      "end"
    ].join("\n"), createTourContext("/tmp/component.mmd"));

    expect(model.elements.filter(({ kind }) => kind === "group").map(({ id, label, renderId }) => [id, label, renderId])).toEqual([
      ["group-region-one", "Region One", undefined],
      ["group-under-score", "under_score", undefined],
      ["group-region-one-2", "Region One-2", undefined],
      ["group-region-one-3", "Region One", undefined]
    ]);
    expect(model.elements.filter(({ kind }) => kind === "transition")).toHaveLength(2);
  });

  it("extracts labeled flowchart decision branches from both Mermaid label syntaxes", () => {
    const model = createDiagramModel(
      [
        "flowchart TD",
        "  decision{Eligible?} -->|Yes| success[Approved]",
        "  decision -- No --> review{Needs review?}",
        '  review -- "Manual Review" --> manual[Manual Review]',
        "  review --|No| rejected[Rejected]",
        "  decision --> unlabelled"
      ].join("\n"),
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition")).toMatchObject([
      {
        id: "transition-decision-to-success-yes",
        kind: "transition",
        label: "Eligible? → Approved: Yes",
        renderId: "L_decision_success_0",
        renderOrder: 0,
        renderSourceId: "decision",
        renderTargetId: "success"
      },
      {
        id: "transition-decision-to-review-no",
        kind: "transition",
        label: "Eligible? → Needs review?: No",
        renderId: "L_decision_review_0",
        renderOrder: 1,
        renderSourceId: "decision",
        renderTargetId: "review"
      },
      {
        id: "transition-review-to-manual-manual-review",
        kind: "transition",
        label: "Needs review? → Manual Review: Manual Review",
        renderId: "L_review_manual_0",
        renderOrder: 2,
        renderSourceId: "review",
        renderTargetId: "manual"
      },
      {
        id: "transition-review-to-rejected-no",
        kind: "transition",
        label: "Needs review? → Rejected: No",
        renderId: "L_review_rejected_0",
        renderOrder: 3,
        renderSourceId: "review",
        renderTargetId: "rejected"
      },
      { id: "transition-decision-to-unlabelled-unlabeled", renderOrder: 4 }
    ]);
    expect(model.renderSource).toContain("decision --> unlabelled");
  });

  it("disambiguates repeated endpoint and label transition keys in source order", () => {
    const model = createDiagramModel(
      [
        "flowchart TD",
        "  decision -- Yes --> approved",
        "  decision -->|Yes| approved",
        "  decision -- No --> approved"
      ].join("\n"),
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition").map((element) => ({
      id: element.id,
      renderId: element.renderId
    }))).toEqual([
      { id: "transition-decision-to-approved-yes", renderId: "L_decision_approved_0" },
      { id: "transition-decision-to-approved-yes-2", renderId: "L_decision_approved_2" },
      { id: "transition-decision-to-approved-no", renderId: "L_decision_approved_3" }
    ]);
  });

  it("extracts single-quoted links from parenthesized and square source shapes", () => {
    const model = createDiagramModel(
      [
        "flowchart TD",
        "  start(Entry) -- 'Continue' --> review[Review]",
        "  review[Review] -- 'Finish' --> done{Done?}",
        "  done --|?| retry"
      ].join("\n"),
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition").map(({ id, label }) => ({ id, label }))).toEqual([
      { id: "transition-start-to-review-continue", label: "Entry → Review: Continue" },
      { id: "transition-review-to-done-finish", label: "Review → Done?: Finish" },
      { id: "transition-done-to-retry-branch", label: "Done? → retry: ?" }
    ]);
  });

  it("ignores comment and node-label arrows while focusing real chained branches", () => {
    const model = createDiagramModel(
      [
        "flowchart TD",
        "  %% ghost -->|No| ghost_result",
        '  quoted["text -->|No| ghost"]',
        "  decorated:::decision -->|Yes| accepted",
        '  metadata@{ shape: diam, label: "More?" } -->|No| rejected',
        "  chain_start -->|Yes| chain_middle -->|No| chain_end",
        "  reverse_target <--|From left| reverse_source"
      ].join("\n"),
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition").map(({ id }) => id)).toEqual([
      "transition-decorated-to-accepted-yes",
      "transition-metadata-to-rejected-no",
      "transition-chain_start-to-chain_middle-yes",
      "transition-chain_middle-to-chain_end-no",
      "transition-reverse_source-to-reverse_target-from-left"
    ]);
    expect(model.elements.map(({ id }) => id)).not.toContain("ghost");
  });

  it("expands grouped endpoints and maps repeated labeled links after unlabeled edges", () => {
    const grouped = createDiagramModel(
      "flowchart TD\n  alpha & beta -->|Yes| gamma & delta",
      createTourContext("/tmp/decision-tree.mmd")
    );
    const repeated = createDiagramModel(
      "flowchart TD\n  A --> B\n  A -->|Yes| B",
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(grouped.elements.filter((element) => element.kind === "transition").map(({ id }) => id)).toEqual([
      "transition-alpha-to-gamma-yes",
      "transition-alpha-to-delta-yes",
      "transition-beta-to-gamma-yes",
      "transition-beta-to-delta-yes"
    ]);
    expect(repeated.elements.find((element) => element.id === "transition-A-to-B-yes")?.renderId).toBe("L_A_B_2");
  });

  it("reserves suffixed labeled transition keys before unlabeled links", () => {
    const model = createDiagramModel([
      "flowchart LR", "A --> B", "A -->|Unlabeled| B", "A -->|Unlabeled| B"
    ].join("\n"), createTourContext("/tmp/flowchart.mmd"));
    expect(model.elements.filter(({ kind }) => kind === "transition").map(({ id }) => id)).toEqual([
      "transition-A-to-B-unlabeled-3", "transition-A-to-B-unlabeled", "transition-A-to-B-unlabeled-2"
    ]);
  });

  it("reserves cross-family numeric candidates used by later labeled links", () => {
    const model = createDiagramModel([
      "flowchart LR", "A -->|Unlabeled 2| B", "A --> B", "A -->|Unlabeled| B", "A -->|Unlabeled| B"
    ].join("\n"), createTourContext("/tmp/flowchart.mmd"));
    expect(model.elements.filter(({ kind }) => kind === "transition").map(({ id }) => id)).toEqual([
      "transition-A-to-B-unlabeled-2", "transition-A-to-B-unlabeled-4", "transition-A-to-B-unlabeled", "transition-A-to-B-unlabeled-3"
    ]);
  });

  it("accepts explicit Unicode subgraph IDs", () => {
    const model = createDiagramModel("flowchart LR\nsubgraph géo [Area]\nA --> B\nend", createTourContext("/tmp/flowchart.mmd"));
    expect(model.elements.find(({ kind }) => kind === "group")).toMatchObject({
      id: "group-géo", label: "Area", renderId: "géo", renderMemberIds: ["A", "B"]
    });
  });

  it("accepts explicit subgraph IDs starting with an underscore or digit", () => {
    const model = createDiagramModel([
      "flowchart LR", "subgraph _region[Region]", "subgraph 123[Numeric]", "A --> B", "end", "end"
    ].join("\n"), createTourContext("/tmp/flowchart.mmd"));

    expect(model.elements.filter(({ kind }) => kind === "group")).toEqual([
      { id: "group-_region", kind: "group", label: "Region", renderId: "_region", renderOrder: 0, renderMemberIds: ["A", "B"] },
      { id: "group-123", kind: "group", label: "Numeric", renderId: "123", renderOrder: 1, renderMemberIds: ["A", "B"] }
    ]);
  });

  it("matches Mermaid grouped and repeated custom edge render IDs", () => {
    const grouped = createDiagramModel(
      "flowchart TD\n  A & B branch@-->|Yes| C & D",
      createTourContext("/tmp/decision-tree.mmd")
    );
    const repeated = createDiagramModel(
      "flowchart TD\n  A edge@--> B\n  A edge@-->|Yes| C",
      createTourContext("/tmp/decision-tree.mmd")
    );
    const colliding = createDiagramModel(
      "flowchart TD\n  A --> B\n  A L_A_B_0@-->|Yes| C",
      createTourContext("/tmp/decision-tree.mmd")
    );
    const collidingGenerated = createDiagramModel(
      "flowchart TD\n  A L_A_B_2@--> B\n  A -->|Yes| B",
      createTourContext("/tmp/decision-tree.mmd")
    );
    const collidingInitialId = createDiagramModel(
      "flowchart TD\n  A L_C_D_0@--> B\n  A L_C_D_2@--> B\n  C -->|Yes| D",
      createTourContext("/tmp/decision-tree.mmd")
    );
    const generatedIdCollision = createDiagramModel(
      "flowchart TD\n  A L_C_D_0@-->|Yes| B\n  C -->|No| D",
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(grouped.elements.filter((element) => element.kind === "transition").map(({ renderId }) => renderId)).toEqual([
      "L_A_C_0",
      "L_A_D_0",
      "branch",
      "L_B_D_0"
    ]);
    expect(repeated.elements.filter((element) => element.id === "transition-A-to-C-yes")).toMatchObject([
      { renderId: "L_A_C_0", renderSourceId: "A", renderTargetId: "C" }
    ]);
    expect(colliding.elements.filter((element) => element.id === "transition-A-to-C-yes")).toMatchObject([
      { renderId: "L_A_C_0", renderSourceId: "A", renderTargetId: "C" }
    ]);
    expect(collidingGenerated.elements.filter((element) => element.id === "transition-A-to-B-yes")).toMatchObject([
      { renderId: "L_A_B_2", renderSourceId: "A", renderTargetId: "B" }
    ]);
    expect(collidingInitialId.elements.filter((element) => element.id === "transition-C-to-D-yes")).toMatchObject([
      { renderId: "L_C_D_0", renderSourceId: "C", renderTargetId: "D" }
    ]);
    expect(generatedIdCollision.elements.filter(({ id }) => id === "transition-A-to-B-yes" || id === "transition-C-to-D-no").map(({ renderId }) => renderId)).toEqual([
      "L_C_D_0",
      "L_C_D_0"
    ]);
  });

  it("keeps quoted branch and shape labels intact and ignores empty labels", () => {
    const model = createDiagramModel(
      [
        "flowchart TD",
        '  A -- "Not (approved)" --> B',
        "  M -- No (retry) --> N",
        "  C -->|Normal-size| D",
        "  E -->|passed.| F",
        "  G -->| | H",
        "  K <-->|Yes| L",
        "  M --Yes--> N",
        "  X --> Y --> Z",
        '  I["prefix ] text I -->|Fake| J"]',
        "  T ---> U ---> V",
        "  W ===> X ===> Y",
        "  AA --o AB --> AC",
        "  Q --open--> R",
        "  S --xray--> T"
      ].join("\n"),
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition" && element.label.includes(": ")).map(({ id, label }) => [id, label])).toEqual([
      ["transition-A-to-B-not-approved", "A → B: Not (approved)"],
      ["transition-M-to-N-no-retry", "M → N: No (retry)"],
      ["transition-C-to-D-normal-size", "C → D: Normal-size"],
      ["transition-E-to-F-passed", "E → F: passed."],
      ["transition-K-to-L-yes", "K → L: Yes"],
      ["transition-M-to-N-yes", "M → N: Yes"]
    ]);
    expect(model.elements.map(({ id }) => id)).not.toContain("Not");
    expect(model.elements.map(({ id }) => id)).not.toContain("J");
    expect(model.elements.map(({ id }) => id)).toContain("Y");
    expect(model.elements.map(({ id }) => id)).toContain("Z");
    expect(model.elements.map(({ id }) => id)).toEqual(expect.arrayContaining(["U", "X", "AB", "pen", "ray", "R", "T"]));
    const transitionEndpoints = model.elements
      .filter((element) => element.kind === "transition")
      .map(({ renderSourceId, renderTargetId }) => `${renderSourceId}->${renderTargetId}`);
    expect(transitionEndpoints).not.toContain("T->V");
    expect(transitionEndpoints).not.toContain("W->Y");
    expect(transitionEndpoints).not.toContain("AA->AC");
    expect(transitionEndpoints).not.toContain("Q->R");
    expect(transitionEndpoints).not.toContain("S->T");
  });

  it("extracts links inside semicolon-delimited subgraph statements", () => {
    const model = createDiagramModel(
      "flowchart TD\n  subgraph Inner; A -->|Yes| B; end",
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition")).toMatchObject([
      { id: "transition-A-to-B-yes", renderId: "L_A_B_0", renderSourceId: "A", renderTargetId: "B" }
    ]);
    expect(model.elements.filter(({ kind }) => kind === "group")).toMatchObject([
      { id: "group-inner", label: "Inner", renderMemberIds: ["A", "B"] }
    ]);
  });

  it("accepts compact inline labels and keeps repeated Mermaid IDs on generated links", () => {
    const compact = createDiagramModel(
      "flowchart TD\n  A --Yes--> B",
      createTourContext("/tmp/decision-tree.mmd")
    );
    const colliding = createDiagramModel(
      "flowchart TD\n  A L_C_D_0@-->|Yes| B\n  C -->|No| D",
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(compact.elements.filter((element) => element.kind === "transition")).toMatchObject([
      { id: "transition-A-to-B-yes", label: "A → B: Yes" }
    ]);
    expect(compact.elements.map(({ id }) => id)).toEqual(["A", "B", "transition-A-to-B-yes"]);
    expect(colliding.elements.filter((element) => element.kind === "transition")).toMatchObject([
      { id: "transition-A-to-B-yes", renderId: "L_C_D_0", renderSourceId: "A", renderTargetId: "B" },
      { id: "transition-C-to-D-no", renderId: "L_C_D_0", renderSourceId: "C", renderTargetId: "D" }
    ]);
  });

  it("uses Mermaid custom edge IDs for rendered branch lookup", () => {
    const model = createDiagramModel(
      "flowchart TD\n  decision yes_branch@-->|Yes| approved",
      createTourContext("/tmp/decision-tree.mmd")
    );

    expect(model.elements.find((element) => element.kind === "transition")).toMatchObject({
      id: "transition-decision-to-approved-yes",
      renderId: "yes_branch"
    });
  });

  it("ignores flowchart metadata nodes that do not provide labels", () => {
    const model = createDiagramModel(
      [
        "flowchart LR",
        "  unlabeled@{ shape: rect }",
        '  empty@{ shape: rect, label: "" }',
        "  -- detached --> orphan"
      ].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.elements).toEqual([]);
  });

  it("keeps first flowchart order and updates duplicate explicit labels", () => {
    const model = createDiagramModel(
      ["flowchart LR", "  source --> target", "  target[Latest Target] --> done[Done]"].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.elements.filter(({ kind }) => kind === "node")).toEqual([
      { id: "source", kind: "node", label: "source" },
      { id: "target", kind: "node", label: "Latest Target" },
      { id: "done", kind: "node", label: "Done" }
    ]);
    expect(model.elements.filter(({ kind }) => kind === "transition").map(({ id }) => id)).toEqual([
      "transition-source-to-target-unlabeled", "transition-target-to-done-unlabeled"
    ]);
  });

  it("creates generated overview and node focus steps", () => {
    expect(
      createGeneratedSteps([{ id: "api_gateway", kind: "node", label: "API Gateway" }], "Payment Flow")
    ).toEqual([
      {
        focus: [],
        index: 1,
        text: "Overview of Payment Flow."
      },
      {
        focus: [{ id: "api_gateway", kind: "node", label: "API Gateway" }],
        index: 2,
        text: "Focus on API Gateway."
      }
    ]);
  });

  it("ignores flowchart non-node statements", () => {
    const model = createDiagramModel(
      [
        "flowchart LR",
        "  start[Start] --> finish[Finish]",
        "  class start primary",
        "  classDef primary fill:#fff",
        "  style finish stroke:#333",
        "  linkStyle 0 stroke:#333",
        "  click start call callback()",
        "  subgraph cluster",
        "  direction TB",
        "  end"
      ].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.elements.filter(({ kind }) => kind === "node")).toEqual([
      { id: "start", kind: "node", label: "Start" },
      { id: "finish", kind: "node", label: "Finish" }
    ]);
    expect(model.elements.filter(({ kind }) => kind === "group")).toEqual([
      { id: "group-cluster", kind: "group", label: "cluster", renderOrder: 0 }
    ]);
  });

  it("keeps multword and Unicode subgraph titles with complete nested membership", () => {
    const model = createDiagramModel([
      "flowchart LR", "subgraph Region One", "subgraph Géographie", "A --> B", "end", "end"
    ].join("\n"), createTourContext("/tmp/flowchart.mmd"));
    expect(model.elements.filter(({ kind }) => kind === "group")).toMatchObject([
      { id: "group-region-one", label: "Region One", renderMemberIds: ["A", "B"] },
      { id: "group-region-one-géographie", label: "Géographie", renderMemberIds: ["A", "B"] }
    ]);
  });

  it("extracts sequence participants and strips tagged message ids from render source", () => {
    const model = createDiagramModel(
      [
        "sequenceDiagram",
        "  autonumber",
        "  actor customer as Customer",
        "  participant portal as Claims Portal",
        "  participant claims_api as Claims API",
        "  participant fraud as Fraud Service",
        "  customer->>portal: [start_claim] Start claim",
        "  portal->>claims_api: [open_case] Open case",
        "  claims_api->>fraud: [fraud_screen] Run fraud screen",
        "  alt Claim needs manual review",
        "    fraud-->>claims_api: [manual_review] Route to review queue",
        "  else Claim is routine",
        "    fraud-->>claims_api: [straight_through] Approve straight through",
        "  end",
        "  opt Policy lookup required",
        "    claims_api->>fraud: [policy_check] Check policy status",
        "    fraud-->>claims_api: [policy_ok] Policy remains active",
        "  end",
        "  loop Notify until customer confirms",
        "    claims_api->>fraud: [status_update] Send progress update",
        "    fraud-->>customer: Claim status update",
        "  end"
      ].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.type).toBe("sequence");
    expect(model.elements).toEqual([
      { id: "customer", kind: "participant", label: "Customer" },
      { id: "portal", kind: "participant", label: "Claims Portal" },
      { id: "claims_api", kind: "participant", label: "Claims API" },
      { id: "fraud", kind: "participant", label: "Fraud Service" },
      { id: "start_claim", kind: "message", label: "Start claim" },
      { id: "open_case", kind: "message", label: "Open case" },
      { id: "fraud_screen", kind: "message", label: "Run fraud screen" },
      { id: "manual_review", kind: "message", label: "Route to review queue" },
      { id: "straight_through", kind: "message", label: "Approve straight through" },
      { id: "policy_check", kind: "message", label: "Check policy status" },
      { id: "policy_ok", kind: "message", label: "Policy remains active" },
      { id: "status_update", kind: "message", label: "Send progress update" }
    ]);
    expect(model.renderSource).toContain("autonumber");
    expect(model.renderSource).toContain("alt Claim needs manual review");
    expect(model.renderSource).toContain("opt Policy lookup required");
    expect(model.renderSource).toContain("loop Notify until customer confirms");
    expect(model.renderSource).toContain("customer->>portal: [start_claim] Start claim");
  });

  it("extracts named and nested states plus deterministic transition focus keys", () => {
    const source = [
      "stateDiagram-v2",
      "[*] --> Draft",
      'state "Needs review" as Review',
      "Draft --> Review : submit [complete] / notify",
      "Draft --> Review : submit [complete] / notify",
      "Review --> Review : request changes",
      "state Processing {",
      "  state choice <<choice>>",
      "  [*] --> choice",
      "  choice --> Complete : approved",
      "}",
      "Review --> Processing"
    ].join("\n");
    const model = createDiagramModel(source, createTourContext("/tmp/state.mmd"));

    expect(model.type).toBe("stateDiagram");
    expect(model.renderSource).toBe(source);
    expect(model.elements).toEqual([
      { id: "state-draft", kind: "state", label: "Draft", renderId: "Draft" },
      { id: "transition-start-marker-to-state-draft-unlabeled", kind: "transition", label: "Start → Draft", renderOrder: 0, renderSourceId: "start-marker", renderTargetId: "state-draft" },
      { id: "state-review", kind: "state", label: "Needs review", renderId: "Review" },
      {
        id: "transition-state-draft-to-state-review-submit-complete-notify",
        kind: "transition",
        label: "Draft → Needs review: submit [complete] / notify",
        renderOrder: 1,
        renderSourceId: "state-draft",
        renderTargetId: "state-review"
      },
      {
        id: "transition-state-draft-to-state-review-submit-complete-notify-2",
        kind: "transition",
        label: "Draft → Needs review: submit [complete] / notify",
        renderOrder: 2,
        renderSourceId: "state-draft",
        renderTargetId: "state-review"
      },
      {
        id: "transition-state-review-to-state-review-request-changes",
        kind: "transition",
        label: "Needs review → Needs review: request changes",
        renderOrder: 3,
        renderSourceId: "state-review",
        renderTargetId: "state-review"
      },
      { id: "state-processing", kind: "state", label: "Processing", renderId: "Processing" },
      { id: "state-processing-choice", kind: "state", label: "choice", renderId: "choice" },
      {
        id: "transition-start-marker-to-state-processing-choice-unlabeled",
        kind: "transition",
        label: "Start → choice",
        renderOrder: 4,
        renderSourceId: "start-marker",
        renderTargetId: "state-processing-choice"
      },
      { id: "state-processing-complete", kind: "state", label: "Complete", renderId: "Complete" },
      {
        id: "transition-state-processing-choice-to-state-processing-complete-approved",
        kind: "transition",
        label: "choice → Complete: approved",
        renderOrder: 5,
        renderSourceId: "state-processing-choice",
        renderTargetId: "state-processing-complete"
      },
      {
        id: "transition-state-review-to-state-processing-unlabeled",
        kind: "transition",
        label: "Needs review → Processing",
        renderOrder: 6,
        renderSourceId: "state-review",
        renderTargetId: "state-processing"
      }
    ]);
  });

  it("resolves authored state focus and text references from the player fixture pair", async () => {
    const tour = await loadResolvedTour(
      resolve(process.cwd(), "../web-player/test/fixtures/state/review-lifecycle.tour.yaml")
    );

    expect(tour.diagram.type).toBe("stateDiagram");
    expect(tour.steps[0]).toMatchObject({
      focus: [{ id: "state-draft", kind: "state", label: "Draft" }],
      text: "A change begins in Draft."
    });
    expect(tour.steps[7]).toMatchObject({
      focus: [{ id: "transition-state-in-review-reviewing-to-state-in-review-reviewing-retry", kind: "transition" }]
    });
    expect(tour.steps[10]).toMatchObject({
      focus: [{ id: "state-in-review-review-decision", kind: "state", label: "review_decision" }],
      text: "The review_decision pseudostate selects a review outcome."
    });
  });

  it("parses Mermaid state labels, compact arrows, and empty transition labels", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "Active: Sending request", "First-->Second", "First --> Second :"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements).toEqual([
      { id: "state-active", kind: "state", label: "Sending request", renderId: "Active" },
      { id: "state-first", kind: "state", label: "First", renderId: "First" },
      { id: "state-second", kind: "state", label: "Second", renderId: "Second" },
      { id: "transition-state-first-to-state-second-unlabeled", kind: "transition", label: "First → Second", renderOrder: 0, renderSourceId: "state-first", renderTargetId: "state-second" },
      { id: "transition-state-first-to-state-second-unlabeled-2", kind: "transition", label: "First → Second", renderOrder: 1, renderSourceId: "state-first", renderTargetId: "state-second" }
    ]);
  });

  it("parses styled state endpoints without turning Mermaid metadata into states", () => {
    const model = createDiagramModel(
      [
        "stateDiagram-v2",
        "accTitle: State metadata",
        "title: Workflow metadata",
        "Active: Sending request",
        "A:::important --> B"
      ].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements).toEqual([
      { id: "state-active", kind: "state", label: "Sending request", renderId: "Active" },
      { id: "state-a", kind: "state", label: "A", renderId: "A" },
      { id: "state-b", kind: "state", label: "B", renderId: "B" },
      {
        id: "transition-state-a-to-state-b-unlabeled",
        kind: "transition",
        label: "A → B",
        renderOrder: 0,
        renderSourceId: "state-a",
        renderTargetId: "state-b"
      }
    ]);
  });

  it("parses styled endpoints after inline accessibility metadata", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "accDescr { Accessible caption }", "A:::important --> B"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition")).toMatchObject([
      { id: "transition-state-a-to-state-b-unlabeled", renderOrder: 0 }
    ]);
  });

  it("ignores frontmatter and multiline accessibility blocks", () => {
    const model = createDiagramModel(
      ["---", "title: Workflow", "---", "stateDiagram-v2", "accDescr {", "Accessible caption", "}", "Still"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements).toEqual([
      { id: "state-still", kind: "state", label: "Still", renderId: "Still" }
    ]);
  });

  it("counts comments after unlabeled transitions but preserves comments inside labels", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "A --> B %% comment", "B --> C : label %% text"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition")).toEqual([
      {
        id: "transition-state-a-to-state-b-unlabeled",
        kind: "transition",
        label: "A → B",
        renderOrder: 0,
        renderSourceId: "state-a",
        renderTargetId: "state-b"
      },
      {
        id: "transition-state-b-to-state-c-label-text",
        kind: "transition",
        label: "B → C: label %% text",
        renderOrder: 1,
        renderSourceId: "state-b",
        renderTargetId: "state-c"
      }
    ]);
  });

  it("keeps a quoted state title when later descriptions appear", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", 'state "Nice state" as A', "A: note 1", "A: note 2"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements).toEqual([
      { id: "state-a", kind: "state", label: "Nice state", renderId: "A" }
    ]);
  });

  it("keeps the first description as the state title", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "A: title", "A: detail"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements).toEqual([
      { id: "state-a", kind: "state", label: "title", renderId: "A" }
    ]);
  });

  it("supports state IDs that begin with an underscore", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "state _Waiting", "_Waiting --> Done"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.map(({ id }) => id)).toEqual([
      "state-waiting",
      "state-done",
      "transition-state-waiting-to-state-done-unlabeled"
    ]);
  });

  it("keeps dotted root IDs distinct from same-named nested states", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "A.B", "state A {", "B --> C", "}", "A.B --> Final"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "state").map(({ id }) => id)).toEqual([
      "state-a-b",
      "state-a",
      "state-a-b-2",
      "state-a-c",
      "state-final"
    ]);
    expect(model.elements.filter((element) => element.kind === "transition").map(({ renderSourceId }) => renderSourceId)).toEqual([
      "state-a-b-2",
      "state-a-b"
    ]);
  });

  it("uses one focus key when Mermaid merges a raw state ID across composites", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "state A {", "Shared --> Left", "}", "state B {", "Shared --> Right", "}"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.filter((element) => element.renderId === "Shared")).toEqual([
      { id: "state-a-shared", kind: "state", label: "Shared", renderId: "Shared" }
    ]);
    expect(model.elements.filter((element) => element.kind === "transition").map(({ renderSourceId }) => renderSourceId)).toEqual([
      "state-a-shared",
      "state-a-shared"
    ]);
  });

  it("does not route legacy stateDiagram headers to the v2 parser", () => {
    const model = createDiagramModel(
      ["stateDiagram", "Still", "Moving"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.type).toBe("flowchart");
    expect(model.elements.every((element) => element.kind !== "state" && element.kind !== "transition")).toBe(true);
  });

  it("preserves Mermaid edge order when note connectors are interleaved", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "A --> B : first", "note right of B : context", "B --> C : next"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition").map(({ renderOrder }) => renderOrder)).toEqual([
      0,
      2
    ]);
  });

  it("ignores multiline note text that resembles Mermaid targets and transitions", () => {
    const model = createDiagramModel(
      [
        "stateDiagram-v2",
        "A --> B",
        "note right of B",
        "Example: revise",
        "C --> D : used in docs",
        "end note",
        "B --> Z : finish"
      ].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition")).toMatchObject([
      { id: "transition-state-a-to-state-b-unlabeled", renderOrder: 0 },
      { id: "transition-state-b-to-state-z-finish", renderOrder: 2 }
    ]);
    expect(model.elements.filter((element) => element.kind === "state").map(({ id }) => id)).toEqual([
      "state-a",
      "state-b",
      "state-z"
    ]);
  });

  it("supports numeric state IDs", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "state 1", "1 --> 2"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements).toEqual([
      { id: "state-1", kind: "state", label: "1", renderId: "1" },
      { id: "state-2", kind: "state", label: "2", renderId: "2" },
      {
        id: "transition-state-1-to-state-2-unlabeled",
        kind: "transition",
        label: "1 → 2",
        renderOrder: 0,
        renderSourceId: "state-1",
        renderTargetId: "state-2"
      }
    ]);
  });

  it("focuses standalone states and bracket pseudostates but skips an unrendered state declaration", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "Still", "Moving", "state Decision [[choice]]", "state Waiting"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements).toEqual([
      { id: "state-still", kind: "state", label: "Still", renderId: "Still" },
      { id: "state-moving", kind: "state", label: "Moving", renderId: "Moving" },
      { id: "state-decision", kind: "state", label: "Decision", renderId: "Decision" }
    ]);
  });

  it("uses final declared state labels for transition text references", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "A --> B : go", "B: Ready to publish"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements).toContainEqual({ id: "state-b", kind: "state", label: "Ready to publish", renderId: "B" });
    expect(model.elements).toContainEqual({
      id: "transition-state-a-to-state-b-go",
      kind: "transition",
      label: "A → Ready to publish: go",
      renderOrder: 0,
      renderSourceId: "state-a",
      renderTargetId: "state-b"
    });
  });

  it("keeps colliding normalized state keys unique even when a natural key uses the suffix", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "FooBar --> [*]", "foo_bar --> [*]", "foo_bar_2 --> [*]"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "state")).toEqual([
      { id: "state-foo-bar", kind: "state", label: "FooBar", renderId: "FooBar" },
      { id: "state-foo-bar-2", kind: "state", label: "foo_bar", renderId: "foo_bar" },
      { id: "state-foo-bar-2-2", kind: "state", label: "foo_bar_2", renderId: "foo_bar_2" }
    ]);
  });

  it("keeps naturally suffixed and repeated transition keys unique", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "A --> B : go", "A --> B : go-2", "A --> B : go"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition").map(({ id }) => id)).toEqual([
      "transition-state-a-to-state-b-go",
      "transition-state-a-to-state-b-go-2",
      "transition-state-a-to-state-b-go-3"
    ]);
  });

  it("exposes only the self-loop Mermaid Dagre actually renders", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "A --> A : first", "A --> A : second", "A --> B : next"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements.filter((element) => element.kind === "transition")).toEqual([
      { id: "transition-state-a-to-state-a-second", kind: "transition", label: "A → A: second", renderOrder: 1, renderSourceId: "state-a", renderTargetId: "state-a" },
      { id: "transition-state-a-to-state-b-next", kind: "transition", label: "A → B: next", renderOrder: 2, renderSourceId: "state-a", renderTargetId: "state-b" }
    ]);
  });

  it("does not create focus targets for reverse arrows Mermaid rejects", () => {
    const model = createDiagramModel(
      ["stateDiagram-v2", "First <-- Second : returned"].join("\n"),
      createTourContext("/tmp/state.mmd")
    );

    expect(model.elements).toEqual([]);
  });

  it("explains that state focus references must use state or transition keys", () => {
    expect(() =>
      resolveLoadedTour({
        context: createTourContext("/tmp/state.tour.yaml"),
        diagramPath: "./state.mmd",
        diagramSource: "stateDiagram-v2\n[*] --> Draft",
        rawTour: {
          version: 1,
          title: "State Tour",
          diagram: "./state.mmd",
          steps: [{ focus: ["Draft"], text: "Start at Draft." }]
        }
      })
    ).toThrow('references unknown Mermaid state or transition key "Draft"');
  });

  it("explains that flowchart focus references may use node, group, or transition keys", () => {
    expect(() =>
      resolveLoadedTour({
        context: createTourContext("/tmp/decision-tree.tour.yaml"),
        diagramPath: "./decision-tree.mmd",
        diagramSource: "flowchart TD\n  decision{Eligible?} -->|Yes| accepted[Accepted]",
        rawTour: {
          version: 1,
          title: "Decision Tree",
          diagram: "./decision-tree.mmd",
          steps: [{ focus: ["missing"], text: "Unknown target." }]
        }
      })
    ).toThrow('references unknown Mermaid node ID, group key, or transition key "missing"');
  });

  it("detects sankey diagrams and extracts unique nodes in first-seen source order", () => {
    const model = createDiagramModel(
      [
        "sankey-beta",
        "Checkout,Gateway,120",
        "Gateway,Fraud Review,20",
        "Gateway,Settlement,100",
        "Fraud Review,Settlement,15",
        "Settlement,Bank,115"
      ].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model).toMatchObject({
      type: "sankey",
      elements: [
        { id: "Checkout", kind: "node", label: "Checkout" },
        { id: "Gateway", kind: "node", label: "Gateway" },
        { id: "Fraud Review", kind: "node", label: "Fraud Review" },
        { id: "Settlement", kind: "node", label: "Settlement" },
        { id: "Bank", kind: "node", label: "Bank" }
      ]
    });
  });

  it("parses common sankey csv details including decimals, quotes, commas, comments, and blank lines", () => {
    const model = createDiagramModel(
      [
        "sankey-beta",
        "%% source,target,value",
        "\"North, America\",Gateway,120.5",
        "",
        "Gateway,\"Quoted \"\"Review\"\"\",20.25",
        "Gateway,Settlement,100"
      ].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.elements).toEqual([
      { id: "North, America", kind: "node", label: "North, America" },
      { id: "Gateway", kind: "node", label: "Gateway" },
      { id: 'Quoted "Review"', kind: "node", label: 'Quoted "Review"' },
      { id: "Settlement", kind: "node", label: "Settlement" }
    ]);
  });

  it("ignores malformed or non-standard sankey rows that do not produce a valid common-case triple", () => {
    const model = createDiagramModel(
      [
        "sankey-beta",
        "Checkout,Gateway,not-a-number",
        "\"Unclosed,Gateway,20",
        "Too,Many,Columns,10",
        ",Gateway,20",
        "Checkout,Gateway,120"
      ].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(model.elements).toEqual([
      { id: "Checkout", kind: "node", label: "Checkout" },
      { id: "Gateway", kind: "node", label: "Gateway" }
    ]);
  });

  it("creates sankey generated steps as overview plus one step per unique node", () => {
    const model = createDiagramModel(
      ["sankey-beta", "Gateway,Settlement,100", "Gateway,Bank,20"].join("\n"),
      createTourContext("/tmp/diagram.mmd")
    );

    expect(createGeneratedSteps(model.elements, "Sankey Example").map((step) => step.text)).toEqual([
      "Overview of Sankey Example.",
      "Focus on Gateway.",
      "Focus on Settlement.",
      "Focus on Bank."
    ]);
  });

  it("fails on duplicate sequence ids", () => {
    expect(() =>
      createDiagramModel(
        ["sequenceDiagram", "  participant user as User", "  user->>user: [user] Recursive"].join(
          "\n"
        ),
        createTourContext("/tmp/diagram.mmd")
      )
    ).toThrow('Tour "/tmp/diagram.mmd": diagram contains duplicate Mermaid sequence id "user"');
  });

  it("resolves authored tour references into player-ready text and focus", () => {
    const resolved = resolveLoadedTour({
      context: createTourContext("/tmp/tour.tour.yaml"),
      diagramPath: "./diagram.mmd",
      diagramSource: "flowchart LR\n  api_gateway[API Gateway]",
      rawTour: {
        version: 1,
        title: "Valid Tour",
        diagram: "./diagram.mmd",
        steps: [
          {
            focus: ["api_gateway"],
            text: "Focus on {{api_gateway}}."
          }
        ]
      }
    });

    expect(resolved.steps).toEqual([
      {
        focus: [{ id: "api_gateway", kind: "node", label: "API Gateway" }],
        index: 1,
        text: "Focus on API Gateway."
      }
    ]);
  });

  it("resolves sankey authored references by visible label and picks first duplicate match", () => {
    const resolved = resolveLoadedTour({
      context: createTourContext("/tmp/tour.tour.yaml"),
      diagramPath: "./diagram.mmd",
      diagramSource: ["sankey-beta", "Gateway,Settlement,100", "Gateway,Bank,20"].join("\n"),
      rawTour: {
        version: 1,
        title: "Valid Tour",
        diagram: "./diagram.mmd",
        steps: [
          {
            focus: ["Gateway"],
            text: "Focus on {{Gateway}}."
          }
        ]
      }
    });

    expect(resolved.steps).toEqual([
      {
        focus: [{ id: "Gateway", kind: "node", label: "Gateway" }],
        index: 1,
        text: "Focus on Gateway."
      }
    ]);
  });

  it("indexes sankey labels when authored labels differ from internal ids", () => {
    const element = { id: "gateway__internal", kind: "node" as const, label: "Gateway" };
    const index = createElementIndex([element], "sankey");

    expect(index.get("gateway__internal")).toEqual(element);
    expect(index.get("Gateway")).toEqual(element);
  });
});
