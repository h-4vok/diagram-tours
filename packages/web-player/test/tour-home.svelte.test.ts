import { render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RECENT_STORAGE_KEY } from "../src/lib/browse-recents";
import TourHome from "../src/lib/tour-home.svelte";
import { createEntry } from "./fixtures/create-entry";

const entries = [
  createEntry({ slug: "cloud-bill", title: "Where the cloud bill goes", type: "pie" }),
  createEntry({ slug: "payments", title: "Payments" })
];

describe("tour-home.svelte", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("lists every tour with its kind and length", () => {
    render(TourHome, { entries });

    const tours = screen.getAllByTestId("home-tour");

    expect(tours.map((tour) => tour.getAttribute("href"))).toEqual(["/payments", "/cloud-bill"]);
    expect(tours[1].textContent).toContain("Pie chart, 3 steps");
    expect(screen.queryByTestId("home-resume")).toBeNull();
    expect(screen.queryByTestId("home-missing-tour")).toBeNull();
  });

  it("continues a started tour at its step", async () => {
    window.localStorage.setItem(RECENT_STORAGE_KEY, '[{"slug":"payments","step":2}]');
    render(TourHome, { entries });

    const resume = await screen.findByTestId("home-resume");

    expect(resume.textContent).toContain("Continue at step 2 of 3");
    expect(resume.getAttribute("href")).toBe("/payments?step=2");
    expect(screen.getAllByTestId("home-tour")[0].getAttribute("href")).toBe("/payments?step=2");
  });

  it("still lists the tours when storage is blocked", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    render(TourHome, { entries });

    expect(screen.getAllByTestId("home-tour")).toHaveLength(2);
  });

  it("explains a link to a tour that is not there", () => {
    render(TourHome, { entries, missingSlug: "old/name" });

    expect(screen.getByTestId("home-missing-tour").textContent).toContain('There is no tour at "old/name".');
  });
});
