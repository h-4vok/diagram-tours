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
  it("lists the tours when the link names none, and says so when it names a missing one", async () => {
    const entries = ["first", "second"].map((slug) => ({
      slug, sourcePath: `${slug}.mmd`, title: slug, tour: resolvedPaymentFlowTour
    }));
    (window as { __DIAGRAM_TOUR_DATA__?: unknown }).__DIAGRAM_TOUR_DATA__ = {};

    render(Page, {
      data: { collection: { entries, skipped: [] }, initialStepIndex: 0, selectedSlug: "", tour: null }
    });

    expect(screen.getAllByTestId("home-tour")[1].getAttribute("href")).toBe("#/second");

    window.location.hash = "#/gone";
    expect((await screen.findByTestId("home-missing-tour")).textContent).toContain('"gone"');
  });

  it("gives the only tour its own link", async () => {
    const entries = [{ slug: "only", sourcePath: "only.mmd", title: "Only", tour: resolvedPaymentFlowTour }];
    (window as { __DIAGRAM_TOUR_DATA__?: unknown }).__DIAGRAM_TOUR_DATA__ = {};

    render(Page, {
      data: { collection: { entries, skipped: [] }, initialStepIndex: 0, selectedSlug: "only", tour: resolvedPaymentFlowTour }
    });

    await waitFor(() => expect(window.location.hash).toBe("#/only"));
    expect(screen.getByTestId("player-canvas")).toBeDefined();
  });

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
