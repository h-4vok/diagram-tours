import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { loadResolvedTour } from "../src/authored-tour-loader.js";
import { EXAMPLES_ROOT } from "./parser-test-support.js";

const FIXTURES_ROOT = resolve(EXAMPLES_ROOT, "../packages/web-player/test/fixtures");

describe("data flow tours", () => {
  it("resolves processes, entities, stores, and labelled flows", async () => {
    const tour = await loadResolvedTour(resolve(FIXTURES_ROOT, "data-flow/payment-intake.tour.yaml"));

    expect(tour.steps.map(({ text }) => text)).toEqual([
      "Customer portal → Order intake: order (items, EUR)",
      "Payments ledger, Audit log and Review cases are stores.",
      "Order intake writes and replies."
    ]);
  });

  it("loads the example with every authored focus key", async () => {
    const tour = await loadResolvedTour(resolve(EXAMPLES_ROOT, "data-flow/order-processing.tour.yaml"));

    expect(tour.steps).toHaveLength(8);
  });
});
