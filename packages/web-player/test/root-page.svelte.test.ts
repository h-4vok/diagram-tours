import { render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";

import Page from "../src/routes/+page.svelte";
import { resolvedPaymentFlowTour } from "./fixtures/resolved-tour";

vi.mock("$app/navigation", () => ({ goto: vi.fn() }));
vi.mock("../src/lib/mermaid-diagram", () => ({
  renderMermaidDiagram: vi.fn(async () => {}),
  applyFocusState: vi.fn(),
  getMermaidErrorMessage: () => ""
}));

afterEach(() => {
  delete (window as { __DIAGRAM_TOUR_DATA__?: unknown }).__DIAGRAM_TOUR_DATA__;
  window.location.hash = "";
});

describe("static root page", () => {
  it("plays the hash-linked tour with its own steps, not the first tour's", async () => {
    const other = {
      ...resolvedPaymentFlowTour,
      title: "Other",
      steps: resolvedPaymentFlowTour.steps.map((step) => ({ ...step, text: "Text of the other tour." }))
    };
    const entries = [
      { slug: "first", sourcePath: "first.mmd", title: "First", tour: resolvedPaymentFlowTour },
      { slug: "my flows/other", sourcePath: "my flows/other.mmd", title: "Other", tour: other }
    ];
    (window as { __DIAGRAM_TOUR_DATA__?: unknown }).__DIAGRAM_TOUR_DATA__ = {};
    window.location.hash = "#/my%20flows/other?step=2";

    render(Page, {
      data: {
        collection: { entries, skipped: [] },
        initialStepIndex: 0,
        selectedSlug: "first",
        tour: resolvedPaymentFlowTour
      }
    });

    await waitFor(() => {
      expect(screen.getAllByTestId("step-text").at(-1)?.textContent).toContain("Text of the other tour.");
    });
  });
});
