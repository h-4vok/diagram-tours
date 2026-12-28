import { fireEvent, render, screen, waitFor, within } from "@testing-library/svelte";
import { tick } from "svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { afterNavigateMock, gotoMock, pageState, resetNavigationMocks, setPageUrl } = vi.hoisted(() => {
  const currentPage = {
    url: new URL("https://example.test/payment-flow")
  };
  const afterNavigateCallbacks = new Set<(value: { to: { url: URL } }) => void>();

  return {
    afterNavigateMock(callback: (value: { to: { url: URL } }) => void) {
      afterNavigateCallbacks.add(callback);
    },
    gotoMock: vi.fn(() => Promise.resolve()),
    pageState: currentPage,
    resetNavigationMocks() {
      afterNavigateCallbacks.clear();
    },
    setPageUrl(url: string) {
      currentPage.url = new URL(url);
      afterNavigateCallbacks.forEach((run) => run({ to: currentPage }));
    }
  };
});

vi.mock("$app/navigation", () => ({
  invalidateAll: vi.fn(),
  afterNavigate: afterNavigateMock,
  goto: gotoMock
}));

vi.mock("$app/state", () => ({
  page: pageState
}));

import Layout from "../src/routes/+layout.svelte";
import {
  FAVORITES_STORAGE_KEY
} from "../src/lib/browse-favorites";
import { ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE } from "../src/lib/interaction-context";
import { RECENT_STORAGE_KEY } from "../src/lib/browse-recents";
import {
  nestedTourCollection,
  resolvedTourCollection,
  singleTourCollection
} from "./fixtures/tour-collection";

const directorySourceTarget = {
  kind: "directory" as const,
  label: "examples",
  path: "/repo/examples"
};

describe("+layout.svelte", () => {
  beforeEach(() => {
    gotoMock.mockClear();
    resetNavigationMocks();
    window.localStorage.clear();
    setPageUrl("https://example.test/payment-flow");
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn(() => Promise.resolve())
      }
    });
  });

  it("renders the top bar and a single command-palette trigger", async () => {
    render(Layout, {
      data: {
        collection: singleTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    expect(await screen.findByText("diagram-tours")).toBeDefined();
    expect(screen.getByTestId("topbar-left")).toBeDefined();
    expect(screen.getByTestId("topbar-center")).toBeDefined();
    expect(screen.getByTestId("topbar-right")).toBeDefined();
    expect(screen.getByTestId("search-hint-trigger")).toBeDefined();
    expect(screen.queryByTestId("browse-trigger")).toBeNull();
    expect(screen.queryByTestId("browse-panel")).toBeNull();
  });

  it("points the brand at the home page once a second tour appears", async () => {
    const { rerender } = render(Layout, {
      data: { collection: singleTourCollection, sourceTarget: directorySourceTarget }
    });
    const readBrandHref = () => screen.getByRole("link", { name: "diagram-tours" }).getAttribute("href");

    expect(readBrandHref()).toBe(`/${singleTourCollection.entries[0]!.slug}`);
    await rerender({ data: { collection: nestedTourCollection, sourceTarget: directorySourceTarget } });
    expect(readBrandHref()).toBe("/");
  });

  it("opens the command palette from the search hint", async () => {
    render(Layout, {
      data: {
        collection: nestedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    expect(screen.getByRole("link", { name: "Made with Diagram Tours" }).getAttribute("href")).toBe(
      "https://github.com/h-4vok/diagram-tours"
    );

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));

    expect(await screen.findByTestId("browse-panel")).toBeDefined();
    expect(screen.getByTestId("browse-search-input")).toBeDefined();
    expect(screen.getAllByTestId("browse-tour-row")).toHaveLength(1);
    expect(screen.getByTestId("browse-recent-row")).toBeDefined();
    expect(screen.getByText("All Diagrams")).toBeDefined();
    expect(screen.queryByTestId("browse-folder-row")).toBeNull();
  });

  it("keeps the palette open when a step navigation settles in a static build", async () => {
    vi.stubGlobal("__DIAGRAM_TOUR_DATA__", {});
    window.location.hash = "#/payment-flow?step=2";
    setPageUrl("file:///dist/index.html#/payment-flow?step=2");

    try {
      render(Layout, {
        data: {
          collection: nestedTourCollection,
          sourceTarget: directorySourceTarget
        }
      });
      await fireEvent.click(screen.getByTestId("search-hint-trigger"));
      setPageUrl("file:///dist/index.html#/payment-flow?step=2");
      await tick();

      expect(screen.getByTestId("browse-panel")).toBeDefined();
    } finally {
      vi.unstubAllGlobals();
      window.location.hash = "";
    }
  });

  it("shows favorites and recents as separate sections above all diagrams", async () => {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, '["payments-platform-overview"]');
    window.localStorage.setItem(RECENT_STORAGE_KEY, '["payment-flow"]');

    render(Layout, {
      data: {
        collection: nestedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));

    expect((await screen.findByTestId("browse-favorites")).textContent).toContain("Favorites");
    expect(screen.getByText("Recent")).toBeDefined();
    expect(screen.getByTestId("browse-favorite-row").textContent).toContain("Payments Platform Overview");
    expect(screen.getByTestId("browse-recent-row").textContent).toContain("Payment Flow");
  });

  it("filters tours by text and shows an empty state when there are no matches", async () => {
    render(Layout, {
      data: {
        collection: nestedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));
    await fireEvent.input(screen.getByTestId("browse-search-input"), {
      currentTarget: { value: "pltf" },
      target: { value: "pltf" }
    });

    expect(screen.getByText("Payments Platform Overview")).toBeDefined();
    expect(within(screen.getByTestId("browse-panel")).queryByText("Payment Flow")).toBeNull();

    await fireEvent.input(screen.getByTestId("browse-search-input"), {
      currentTarget: { value: "missing" },
      target: { value: "missing" }
    });

    expect((await screen.findByTestId("browse-empty-state")).textContent).toContain(
      'No tours match "missing".'
    );
  });

  it("pins favorites in local storage from the command palette", async () => {
    render(Layout, {
      data: {
        collection: nestedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));
    const refundRow = screen
      .getAllByTestId("browse-tour-row")
      .find((element) => element.textContent?.includes("Payments Platform Overview"));

    expect(refundRow).toBeDefined();

    await fireEvent.click(within(refundRow!).getByTestId("favorite-toggle"));

    expect(window.localStorage.getItem(FAVORITES_STORAGE_KEY)).toBe('["payments-platform-overview"]');
    expect((await screen.findByTestId("browse-favorites")).textContent).toContain("Payments Platform Overview");
  });

  it("opens the command palette from Ctrl/Cmd+K and slash, but ignores slash while typing", async () => {
    render(Layout, {
      data: {
        collection: resolvedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    const outsideInput = document.createElement("input");
    document.body.appendChild(outsideInput);
    outsideInput.focus();

    await fireEvent.keyDown(window, { key: "/" });
    expect(screen.queryByTestId("browse-panel")).toBeNull();

    document.body.removeChild(outsideInput);
    await fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByTestId("browse-panel")).toBeDefined();

    await fireEvent.keyDown(window, { key: "Escape" });
    await fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(await screen.findByTestId("browse-panel")).toBeDefined();

    await fireEvent.keyDown(window, { key: "Escape" });
    await fireEvent.keyDown(window, { key: "/" });
    expect(await screen.findByTestId("browse-panel")).toBeDefined();
  });

  it("tracks the active row from the current route, arrow keys, and enter", async () => {
    setPageUrl("https://example.test/payments-platform-overview");

    render(Layout, {
      data: {
        collection: resolvedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));

    const refundOption = screen
      .getAllByRole("option")
      .find((element) => element.textContent?.includes("Payments Platform Overview"));

    expect(refundOption?.getAttribute("aria-selected")).toBe("true");

    await fireEvent.keyDown(window, { key: "ArrowDown" });
    await fireEvent.keyDown(window, { key: "Enter" });

    expect(gotoMock).toHaveBeenCalledWith("/payment-flow", { replaceState: false });
  });

  it("shows which step matches and opens that step", async () => {
    render(Layout, { data: { collection: resolvedTourCollection, sourceTarget: directorySourceTarget } });

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));
    await fireEvent.input(screen.getByTestId("browse-search-input"), { target: { value: "durable" } });

    expect(screen.getByTestId("browse-match").textContent).toContain("Step 2:");

    await fireEvent.keyDown(window, { key: "Enter" });

    expect(gotoMock).toHaveBeenCalledWith("/payments-platform-overview?step=2", { replaceState: false });
  });

  it("replaces the history entry when the search result is in the open tour", async () => {
    setPageUrl("https://example.test/payments-platform-overview");
    render(Layout, { data: { collection: resolvedTourCollection, sourceTarget: directorySourceTarget } });

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));
    await fireEvent.input(screen.getByTestId("browse-search-input"), { target: { value: "durable" } });
    await fireEvent.click(screen.getByRole("option"));

    expect(gotoMock).toHaveBeenCalledWith("/payments-platform-overview?step=2", { replaceState: true });
  });

  it("remembers the step of the open tour, and nothing for pages without one", async () => {
    render(Layout, { data: { collection: resolvedTourCollection, sourceTarget: directorySourceTarget } });

    setPageUrl("https://example.test/payment-flow?step=3");
    setPageUrl("https://example.test/unknown?step=2");
    setPageUrl("https://example.test/");

    expect(window.localStorage.getItem(RECENT_STORAGE_KEY)).toBe('[{"slug":"payment-flow","step":3}]');
  });

  it("opens the shortcuts from ? and from the top bar, but not while typing", async () => {
    render(Layout, { data: { collection: resolvedTourCollection, sourceTarget: directorySourceTarget } });

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));
    await fireEvent.keyDown(screen.getByTestId("browse-search-input"), { key: "?", shiftKey: true });
    expect(screen.queryByTestId("shortcuts-dialog")).toBeNull();

    await fireEvent.keyDown(window, { key: "Escape" });
    await fireEvent.keyDown(window, { ctrlKey: true, key: "?" });
    expect(screen.queryByTestId("shortcuts-dialog")).toBeNull();

    await fireEvent.keyDown(window, { key: "?", shiftKey: true });
    expect(screen.getByTestId("shortcuts-dialog").textContent).toContain("First or last step");
    expect(screen.getByTestId("theme-root").getAttribute(ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE)).toBe("shortcuts");

    await fireEvent.keyDown(window, { key: "/" });
    expect(screen.queryByTestId("browse-panel")).toBeNull();

    await fireEvent.click(screen.getByRole("button", { name: "Close shortcuts" }));
    expect(screen.queryByTestId("shortcuts-dialog")).toBeNull();

    await fireEvent.click(screen.getByTestId("shortcuts-trigger"));
    expect(screen.getByTestId("shortcuts-dialog")).toBeDefined();
  });

  it("closes the command palette with escape and the backdrop", async () => {
    render(Layout, {
      data: {
        collection: resolvedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));
    expect(await screen.findByTestId("browse-panel")).toBeDefined();

    await fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByTestId("browse-panel")).toBeNull();

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));
    await new Promise((resolve) => setTimeout(resolve, 160));
    await fireEvent.click(screen.getByTestId("browse-backdrop"));
    expect(screen.queryByTestId("browse-panel")).toBeNull();
  });

  it("publishes active interaction context across overlay transitions", async () => {
    render(Layout, {
      data: {
        collection: resolvedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    const themeRoot = screen.getByTestId("theme-root");
    expect(themeRoot.getAttribute(ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE)).toBe("diagram");

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));
    expect(themeRoot.getAttribute(ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE)).toBe("browse");

    await fireEvent.keyDown(window, { key: "Escape" });
    expect(themeRoot.getAttribute(ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE)).toBe("diagram");

    await fireEvent.click(screen.getByTestId("diagnostics-trigger"));
    expect(themeRoot.getAttribute(ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE)).toBe("diagnostics");

    await fireEvent.keyDown(window, { key: "Escape" });
    expect(themeRoot.getAttribute(ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE)).toBe("diagram");
  });

  it("keeps the command palette open when reopened after a route change settles", async () => {
    setPageUrl("https://example.test/payment-flow");

    render(Layout, {
      data: {
        collection: resolvedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    setPageUrl("https://example.test/payments-platform-overview");
    await fireEvent.click(screen.getByTestId("search-hint-trigger"));

    expect(await screen.findByTestId("browse-panel")).toBeDefined();

    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(screen.getByTestId("browse-panel")).toBeDefined();
  });

  it("updates breadcrumbs when the active route changes inside the shell", async () => {
    render(Layout, {
      data: {
        collection: resolvedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    expect(screen.getByTestId("topbar-breadcrumbs").textContent).toContain("Payment Flow");

    setPageUrl("https://example.test/payments-platform-overview");

    await waitFor(() => {
      expect(screen.getByTestId("topbar-breadcrumbs").textContent).toContain("Payments Platform Overview");
    });
  });

  it("shows the preview notice for single-file author previews", async () => {
    render(Layout, {
      data: {
        collection: singleTourCollection,
        sourceTarget: {
          kind: "file" as const,
          label: "checkout-payment-flow.tour.yaml",
          path: "/repo/examples/flowchart/checkout-payment-flow.tour.yaml"
        }
      }
    });

    await fireEvent.click(screen.getByTestId("search-hint-trigger"));

    expect((await screen.findByTestId("preview-target-notice")).textContent).toContain(
      "Previewing checkout-payment-flow.tour.yaml"
    );
  });

  it("surfaces skipped-tour diagnostics in a structured topbar popover", async () => {
    render(Layout, {
      data: {
        collection: {
          ...resolvedTourCollection,
          skipped: [
            {
              diagnostics: [
                {
                  code: "ghost",
                  location: { column: 4, line: 2 },
                  message: "step 1 focus references unknown Mermaid node id 'ghost'"
                },
                {
                  code: "ghost",
                  location: { column: 11, line: 3 },
                  message: "step 1 text references unknown Mermaid node id 'ghost'"
                }
              ],
              sourceId: "broken.tour.yaml",
              sourcePath: "broken.tour.yaml"
            }
          ]
        },
        sourceTarget: directorySourceTarget
      }
    });

    expect(screen.getByTestId("diagnostics-count").textContent).toBe("2");
    await fireEvent.click(screen.getByTestId("diagnostics-trigger"));

    expect((await screen.findByTestId("diagnostics-summary")).textContent).toContain(
      "2 issues in 1 file."
    );

    const diagnosticsGroup = await screen.findByTestId("diagnostics-group");
    const diagnosticsItems = await screen.findAllByTestId("diagnostics-item");

    expect(diagnosticsGroup.textContent).toContain("broken.tour.yaml");
    expect(diagnosticsItems[0].textContent).toContain("Line 2, column 4");
    expect(diagnosticsItems[0].textContent?.split("unknown Mermaid node id")).toHaveLength(2);

    await fireEvent.click(screen.getByRole("button", { name: "Copy reference broken.tour.yaml:3:11" }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("broken.tour.yaml:3:11");

    await fireEvent.click(screen.getByTestId("diagnostics-close"));
    expect(screen.queryByTestId("diagnostics-panel")).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId("diagnostics-trigger"));
  });

  it("shows a zero state when no diagnostics exist", async () => {
    render(Layout, {
      data: {
        collection: resolvedTourCollection,
        sourceTarget: directorySourceTarget
      }
    });

    expect(screen.getByTestId("diagnostics-count").textContent).toBe("0");
    await fireEvent.click(screen.getByTestId("diagnostics-trigger"));

    expect(await screen.findByRole("heading", { name: "All clear" })).toBeDefined();
    expect(screen.queryByTestId("diagnostics-group")).toBeNull();
  });
});


