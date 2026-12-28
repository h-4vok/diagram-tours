import type * as FsPromises from "node:fs/promises";
import type * as YamlModule from "yaml";

import { afterEach, describe, expect, it, vi } from "vitest";

import { loadResolvedTour } from "../src/index.js";
import {
  FIXTURE_TOUR_PATH,
  createTempTour,
  normalizePath,
  restoreParserTestState
} from "./parser-test-support.js";

afterEach(restoreParserTestState);

describe("@diagram-tour/parser loadResolvedTour", () => {
  it("loads a valid linear tour into a resolved player-ready model", async () => {
    const result = await loadResolvedTour(FIXTURE_TOUR_PATH);

    expect(result).toEqual({
      version: 1,
      sourceKind: "authored",
      title: "Payment Flow",
      diagram: {
        elements: [
          { id: "client", kind: "node", label: "Client" },
          { id: "api_gateway", kind: "node", label: "API Gateway" },
          { id: "validation_service", kind: "node", label: "Validation Service" },
          { id: "payment_service", kind: "node", label: "Payment Service" },
          { id: "payment_provider", kind: "node", label: "Payment Provider" },
          { id: "response", kind: "node", label: "Response" },
          { id: "transition-client-to-api_gateway-unlabeled", kind: "transition", label: "Client → API Gateway", renderId: "L_client_api_gateway_0", renderOrder: 0, renderSourceId: "client", renderTargetId: "api_gateway" },
          { id: "transition-api_gateway-to-validation_service-unlabeled", kind: "transition", label: "API Gateway → Validation Service", renderId: "L_api_gateway_validation_service_0", renderOrder: 1, renderSourceId: "api_gateway", renderTargetId: "validation_service" },
          { id: "transition-validation_service-to-payment_service-unlabeled", kind: "transition", label: "Validation Service → Payment Service", renderId: "L_validation_service_payment_service_0", renderOrder: 2, renderSourceId: "validation_service", renderTargetId: "payment_service" },
          { id: "transition-payment_service-to-payment_provider-unlabeled", kind: "transition", label: "Payment Service → Payment Provider", renderId: "L_payment_service_payment_provider_0", renderOrder: 3, renderSourceId: "payment_service", renderTargetId: "payment_provider" },
          { id: "transition-payment_provider-to-response-unlabeled", kind: "transition", label: "Payment Provider → Response", renderId: "L_payment_provider_response_0", renderOrder: 4, renderSourceId: "payment_provider", renderTargetId: "response" }
        ],
        path: "./payment-flow.mmd",
        source: [
          "flowchart LR",
          "  client[Client] --> api_gateway[API Gateway]",
          "  api_gateway --> validation_service[Validation Service]",
          "  validation_service --> payment_service[Payment Service]",
          "  payment_service --> payment_provider[Payment Provider]",
          "  payment_provider --> response[Response]"
        ].join("\n"),
        type: "flowchart"
      },
      steps: [
        {
          index: 1,
          focus: [{ id: "api_gateway", kind: "node", label: "API Gateway" }],
          text:
            "The API Gateway is the public edge of the checkout system. It receives untrusted traffic from Client and normalizes the request before any payment work begins.\n"
        },
        {
          index: 2,
          focus: [{ id: "validation_service", kind: "node", label: "Validation Service" }],
          text:
            "The Validation Service protects the payment path by rejecting malformed amounts, expired intents, and requests that do not match business rules before they reach Payment Service.\n"
        },
        {
          index: 3,
          focus: [
            { id: "payment_service", kind: "node", label: "Payment Service" },
            { id: "payment_provider", kind: "node", label: "Payment Provider" }
          ],
          text:
            "The Payment Service owns the merchant-side transaction state while Payment Provider talks to the banking network. This split lets the product keep internal business logic separate from external settlement concerns.\n"
        },
        {
          index: 4,
          focus: [{ id: "response", kind: "node", label: "Response" }],
          text:
            "Once the provider result is known, the platform turns it into a stable Response that the client can render without needing to understand provider-specific outcomes.\n"
        }
      ]
    });
  });

  it("accepts a step with empty focus when the text references valid nodes", async () => {
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Empty Focus",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus: []",
        "    text: >",
        "      The {{api_gateway}} exists."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).resolves.toEqual({
      version: 1,
      sourceKind: "authored",
      title: "Empty Focus",
      diagram: {
        elements: [{ id: "api_gateway", kind: "node", label: "API Gateway" }],
        path: "./diagram.mmd",
        source: "flowchart LR\n  api_gateway[API Gateway]",
        type: "flowchart"
      },
      steps: [
        {
          index: 1,
          focus: [],
          text: "The API Gateway exists.\n"
        }
      ]
    });
  });

  it("resolves shaped and bare flowchart nodes in authored focus and text", async () => {
    const tourPath = await createTempTour({
      mermaid: [
        "flowchart LR",
        "  start(Start) --> decision{Decision}",
        "  decision --> archive",
        "  metadata@{ shape: rect, label: Metadata Node }"
      ].join("\n"),
      yaml: [
        "version: 1",
        "title: Mixed Flowchart",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - decision",
        "      - archive",
        "      - metadata",
        "    text: >",
        "      {{decision}} routes to {{archive}} and {{metadata}}."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).resolves.toMatchObject({
      diagram: {
        elements: [
          { id: "start", kind: "node", label: "Start" },
          { id: "decision", kind: "node", label: "Decision" },
          { id: "archive", kind: "node", label: "archive" },
          { id: "metadata", kind: "node", label: "Metadata Node" },
          { id: "transition-start-to-decision-unlabeled", kind: "transition", label: "Start → Decision", renderId: "L_start_decision_0", renderOrder: 0, renderSourceId: "start", renderTargetId: "decision" },
          { id: "transition-decision-to-archive-unlabeled", kind: "transition", label: "Decision → archive", renderId: "L_decision_archive_0", renderOrder: 1, renderSourceId: "decision", renderTargetId: "archive" }
        ]
      },
      steps: [
        {
          focus: [
            { id: "decision", kind: "node", label: "Decision" },
            { id: "archive", kind: "node", label: "archive" },
            { id: "metadata", kind: "node", label: "Metadata Node" }
          ],
          text: "Decision routes to archive and Metadata Node.\n"
        }
      ]
    });
  });

  it("loads a valid class diagram tour with class and member references", async () => {
    const tourPath = await createTempTour({
      mermaid: [
        "classDiagram",
        "  class Animal {",
        "    +String name",
        "    +void speak()",
        "  }",
        "  class Duck {",
        "    +void quack()",
        "  }",
        "  Animal <|-- Duck"
      ].join("\n"),
      yaml: [
        "version: 1",
        "title: Class Tour",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - Animal",
        "      - Animal.name",
        "    text: >",
        "      {{Animal}} exposes {{Animal.name}}."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).resolves.toMatchObject({
      diagram: {
        elements: [
          { id: "Animal", kind: "node", label: "Animal" },
          { id: "Animal.name", kind: "node", label: "+String name" },
          { id: "Animal.speak", kind: "node", label: "+void speak()" },
          { id: "Duck", kind: "node", label: "Duck" },
          { id: "Duck.quack", kind: "node", label: "+void quack()" }
        ],
        type: "classDiagram"
      },
      steps: [
        {
          focus: [
            { id: "Animal", kind: "node", label: "Animal" },
            { id: "Animal.name", kind: "node", label: "+String name" }
          ],
          text: "Animal exposes +String name.\n"
        }
      ]
    });
  });

  it("deduplicates repeated class and member declarations in class diagrams", async () => {
    const tourPath = await createTempTour({
      mermaid: [
        "classDiagram",
        "  class Animal {",
        "    +String name",
        "  }",
        "  class Animal {",
        "    +String name",
        "  }"
      ].join("\n"),
      yaml: [
        "version: 1",
        "title: Duplicate Class Tour",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - Animal",
        "    text: >",
        "      {{Animal}} remains unique."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).resolves.toMatchObject({
      diagram: {
        elements: [
          { id: "Animal", kind: "node", label: "Animal" },
          { id: "Animal.name", kind: "node", label: "+String name" }
        ],
        type: "classDiagram"
      }
    });
  });

  it("fails when the tour version is unsupported", async () => {
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 2",
        "title: Unsupported Version",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus: []",
        "    text: >",
        "      The {{api_gateway}} exists."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": unsupported tour version "2"`
    );
  });

  it("fails when the tour title is missing", async () => {
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus: []",
        "    text: >",
        "      The {{api_gateway}} exists."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": title is required`
    );
  });

  it("fails when the tour diagram path is missing", async () => {
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Missing Diagram",
        "",
        "steps:",
        "  - focus: []",
        "    text: >",
        "      The {{api_gateway}} exists."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": diagram path is required`
    );
  });

  it("fails when the tour has no steps", async () => {
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: ["version: 1", "title: No Steps", "diagram: ./diagram.mmd", "", "steps: []"].join(
        "\n"
      )
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": steps must be a non-empty array`
    );
  });

  it("fails when a focus node does not exist in the mermaid diagram", async () => {
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Invalid Focus",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - missing_node",
        "    text: >",
        "      The {{api_gateway}} exists."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": step 1 focus references unknown Mermaid node ID, group key, or transition key "missing_node"`
    );
  });

  it("fails when a text reference does not exist in the mermaid diagram", async () => {
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Invalid Text Reference",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - api_gateway",
        "    text: >",
        "      The {{missing_node}} does not exist."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": step 1 text references unknown Mermaid node ID, group key, or transition key "missing_node"`
    );
  });

  it("loads a valid sequence tour with participant and message references", async () => {
    const tourPath = await createTempTour({
      mermaid: [
        "sequenceDiagram",
        "  autonumber",
        "  actor customer as Customer",
        "  participant portal as Claims Portal",
        "  participant claims_api as Claims API",
        "  participant fraud as Fraud Service",
        "  participant adjuster_queue as Adjuster Queue",
        "  customer->>portal: [start_claim] Start claim",
        "  portal->>claims_api: [open_case] Open case",
        "  claims_api->>fraud: [fraud_screen] Run fraud screen",
        "  alt Claim needs manual review",
        "    fraud-->>claims_api: [manual_review] Route to review queue",
        "    claims_api->>adjuster_queue: [enqueue_adjuster] Queue adjuster review",
        "  else Claim is routine",
        "    fraud-->>claims_api: [straight_through] Approve straight through",
        "  end",
        "  opt Policy lookup required",
        "    claims_api->>policy: [policy_check] Check policy status",
        "    policy-->>claims_api: [policy_ok] Policy remains active",
        "  end",
        "  loop Notify until customer confirms",
        "    claims_api->>notifications: [status_update] Send progress update",
        "    notifications-->>customer: Claim status update",
        "  end",
        "  claims_api-->>portal: [case_closed] Close case",
        "  portal-->>customer: Claim submitted"
      ].join("\n"),
      yaml: [
        "version: 1",
        "title: Claims Intake Sequence",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - customer",
        "      - start_claim",
        "    text: >",
        "      {{customer}} triggers {{start_claim}}."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).resolves.toEqual({
      version: 1,
      sourceKind: "authored",
      title: "Claims Intake Sequence",
      diagram: {
        elements: [
          { id: "customer", kind: "participant", label: "Customer" },
          { id: "portal", kind: "participant", label: "Claims Portal" },
          { id: "claims_api", kind: "participant", label: "Claims API" },
          { id: "fraud", kind: "participant", label: "Fraud Service" },
          { id: "adjuster_queue", kind: "participant", label: "Adjuster Queue" },
          { id: "start_claim", kind: "message", label: "Start claim" },
          { id: "open_case", kind: "message", label: "Open case" },
          { id: "fraud_screen", kind: "message", label: "Run fraud screen" },
          { id: "manual_review", kind: "message", label: "Route to review queue" },
          { id: "enqueue_adjuster", kind: "message", label: "Queue adjuster review" },
          { id: "straight_through", kind: "message", label: "Approve straight through" },
          { id: "policy_check", kind: "message", label: "Check policy status" },
          { id: "policy_ok", kind: "message", label: "Policy remains active" },
          { id: "status_update", kind: "message", label: "Send progress update" },
          { id: "case_closed", kind: "message", label: "Close case" }
        ],
        path: "./diagram.mmd",
        source: [
          "sequenceDiagram",
          "  autonumber",
          "  actor customer as Customer",
          "  participant portal as Claims Portal",
          "  participant claims_api as Claims API",
          "  participant fraud as Fraud Service",
          "  participant adjuster_queue as Adjuster Queue",
          "  customer->>portal: [start_claim] Start claim",
          "  portal->>claims_api: [open_case] Open case",
          "  claims_api->>fraud: [fraud_screen] Run fraud screen",
          "  alt Claim needs manual review",
          "    fraud-->>claims_api: [manual_review] Route to review queue",
          "    claims_api->>adjuster_queue: [enqueue_adjuster] Queue adjuster review",
          "  else Claim is routine",
          "    fraud-->>claims_api: [straight_through] Approve straight through",
          "  end",
          "  opt Policy lookup required",
          "    claims_api->>policy: [policy_check] Check policy status",
          "    policy-->>claims_api: [policy_ok] Policy remains active",
          "  end",
          "  loop Notify until customer confirms",
          "    claims_api->>notifications: [status_update] Send progress update",
          "    notifications-->>customer: Claim status update",
          "  end",
          "  claims_api-->>portal: [case_closed] Close case",
          "  portal-->>customer: Claim submitted"
        ].join("\n"),
        type: "sequence"
      },
      steps: [
        {
          focus: [
            { id: "customer", kind: "participant", label: "Customer" },
            { id: "start_claim", kind: "message", label: "Start claim" }
          ],
          index: 1,
          text: "Customer triggers Start claim.\n"
        }
      ]
    });
  });

  it("loads a valid sankey tour with visible-label references", async () => {
    const tourPath = await createTempTour({
      mermaid: [
        "sankey-beta",
        "Checkout,Gateway,120",
        "Gateway,Fraud Review,20",
        "Gateway,Settlement,100",
        "Fraud Review,Settlement,15",
        "Settlement,Bank,115"
      ].join("\n"),
      yaml: [
        "version: 1",
        "title: Sankey Tour",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - Gateway",
        "      - Fraud Review",
        "    text: >",
        "      {{Gateway}} can route work through {{Fraud Review}}."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).resolves.toMatchObject({
      title: "Sankey Tour",
      diagram: {
        type: "sankey",
        source: [
          "sankey-beta",
          "Checkout,Gateway,120",
          "Gateway,Fraud Review,20",
          "Gateway,Settlement,100",
          "Fraud Review,Settlement,15",
          "Settlement,Bank,115"
        ].join("\n")
      },
      steps: [
        {
          focus: [
            { id: "Gateway", kind: "node", label: "Gateway" },
            { id: "Fraud Review", kind: "node", label: "Fraud Review" }
          ],
          text: "Gateway can route work through Fraud Review.\n"
        }
      ]
    });
  });

  it("resolves duplicate sankey labels to first source-order match", async () => {
    const tourPath = await createTempTour({
      mermaid: ["sankey-beta", "Gateway,Settlement,100", "Gateway,Bank,20"].join("\n"),
      yaml: [
        "version: 1",
        "title: Sankey Duplicates",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - Gateway",
        "    text: >",
        "      {{Gateway}} is first."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).resolves.toMatchObject({
      steps: [
        {
          focus: [{ id: "Gateway", kind: "node", label: "Gateway" }],
          text: "Gateway is first.\n"
        }
      ]
    });
  });

  it("fails when a sankey focus reference uses an unknown node label", async () => {
    const tourPath = await createTempTour({
      mermaid: ["sankey-beta", "Checkout,Gateway,120"].join("\n"),
      yaml: [
        "version: 1",
        "title: Broken Sankey Tour",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - Missing Label",
        "    text: >",
        "      Overview."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": step 1 focus references unknown Mermaid node label "Missing Label"`
    );
  });

  it("fails when a sankey text reference uses an unknown node label", async () => {
    const tourPath = await createTempTour({
      mermaid: ["sankey-beta", "Checkout,Gateway,120"].join("\n"),
      yaml: [
        "version: 1",
        "title: Broken Sankey Tour",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - Checkout",
        "    text: >",
        "      {{Missing Label}} is not valid."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": step 1 text references unknown Mermaid node label "Missing Label"`
    );
  });

  it("uses the participant id as the label when a sequence participant has no alias", async () => {
    const tourPath = await createTempTour({
      mermaid: ["sequenceDiagram", "  participant api", "  api->>api: [self_check] Self check"].join(
        "\n"
      ),
      yaml: [
        "version: 1",
        "title: Bare Participant",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - api",
        "    text: >",
        "      {{api}} owns {{self_check}}."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).resolves.toMatchObject({
      diagram: {
        elements: [
          { id: "api", kind: "participant", label: "api" },
          { id: "self_check", kind: "message", label: "Self check" }
        ]
      },
      steps: [
        {
          text: "api owns Self check.\n"
        }
      ]
    });
  });

  it("fails when a sequence focus reference uses an unknown participant or message id", async () => {
    const tourPath = await createTempTour({
      mermaid: ["sequenceDiagram", "  participant user as User", "  participant api as API Gateway"].join(
        "\n"
      ),
      yaml: [
        "version: 1",
        "title: Broken Sequence Tour",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - missing_message",
        "    text: >",
        "      Overview."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": step 1 focus references unknown Mermaid participant or message id "missing_message"`
    );
  });

  it("fails when a sequence text reference uses an unknown participant or message id", async () => {
    const tourPath = await createTempTour({
      mermaid: ["sequenceDiagram", "  participant user as User", "  participant api as API Gateway"].join(
        "\n"
      ),
      yaml: [
        "version: 1",
        "title: Broken Sequence Tour",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus:",
        "      - user",
        "    text: >",
        "      {{missing_message}} is not valid."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": step 1 text references unknown Mermaid participant or message id "missing_message"`
    );
  });

  it("fails when a sequence diagram reuses a participant or message id", async () => {
    const tourPath = await createTempTour({
      mermaid: ["sequenceDiagram", "  participant user as User", "  user->>user: [user] Recursive"].join(
        "\n"
      ),
      yaml: [
        "version: 1",
        "title: Duplicate Sequence Id",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus: []",
        "    text: >",
        "      Overview."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": diagram contains duplicate Mermaid sequence id "user"`
    );
  });

  it("wraps underlying file-system errors with tour context", async () => {
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Missing Diagram File",
        "diagram: ./missing-diagram.mmd",
        "",
        "steps:",
        "  - focus: []",
        "    text: >",
        "      The API Gateway exists."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": ENOENT: no such file or directory`
    );
  });

  it("fails when the tour version is missing", async () => {
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "title: Missing Version",
        "diagram: ./diagram.mmd",
        "",
        "steps:",
        "  - focus: []",
        "    text: >",
        "      The {{api_gateway}} exists."
      ].join("\n")
    });

    await expect(loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": unsupported tour version "undefined"`
    );
  });

  it("wraps file-system errors without a diagnostic code", async () => {
    vi.resetModules();
    vi.doMock("node:fs/promises", async () => {
      const actual = (await vi.importActual("node:fs/promises")) as typeof FsPromises;

      return {
        ...actual,
        async readFile(
          path: Parameters<typeof actual.readFile>[0],
          options?: Parameters<typeof actual.readFile>[1]
        ) {
          if (String(path).endsWith("tour.yaml")) {
            throw new Error("boom");
          }

          return actual.readFile(path, options as never);
        }
      };
    });
    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: [
        "version: 1",
        "title: Missing File Error Code",
        "diagram: ./missing-diagram.mmd",
        "",
        "steps:",
        "  - focus: []",
        "    text: >",
        "      The API Gateway exists."
      ].join("\n")
    });

    const parser = await import("../src/index.js");

    await expect(parser.loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": boom`
    );
    vi.doUnmock("node:fs/promises");
    vi.resetModules();
  });

  it("wraps unexpected non-error throws with tour context", async () => {
    vi.resetModules();
    vi.doMock("yaml", async () => {
      const actual = await vi.importActual<YamlModule>("yaml");

      return {
        ...actual,
        parseDocument() {
          throw "bad yaml";
        }
      };
    });

    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: "version: 1"
    });
    const parser = await import("../src/index.js");

    await expect(parser.loadResolvedTour(tourPath)).rejects.toThrow(
      `Tour "${normalizePath(tourPath)}": failed unexpectedly`
    );

    vi.doUnmock("yaml");
    vi.resetModules();
  });

  it("preserves location metadata when wrapping parser errors", async () => {
    vi.resetModules();
    vi.doMock("yaml", async () => {
      const actual = await vi.importActual<YamlModule>("yaml");

      return {
        ...actual,
        parseDocument() {
          const error = new Error("broken yaml");

          (error as Error & { code?: string; location?: { column: number; line: number } }).code =
            "YAML_ERR";
          (error as Error & { code?: string; location?: { column: number; line: number } }).location =
            { column: 3, line: 2 };
          throw error;
        }
      };
    });

    const tourPath = await createTempTour({
      mermaid: "flowchart LR\n  api_gateway[API Gateway]",
      yaml: "version: 1"
    });
    const parser = await import("../src/index.js");

    await expect(parser.loadResolvedTour(tourPath)).rejects.toMatchObject({
      code: "YAML_ERR",
      location: { column: 3, line: 2 },
      message: `Tour "${normalizePath(tourPath)}": broken yaml`
    });

    vi.doUnmock("yaml");
    vi.resetModules();
  });
});
