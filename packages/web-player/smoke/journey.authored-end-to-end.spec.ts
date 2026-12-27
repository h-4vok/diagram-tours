import { expect, test, type Page } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { expectDiagramVisible } from "./smoke-test-helpers";
import { resolveSmokeServerPort } from "./smoke-port";

test.setTimeout(60_000);

test("authored user journeys focus sections, actions, and actors", async ({ page }, testInfo) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-journey-${testInfo.workerIndex}` });
  const server = await startDevServer({ args: ["./examples/journey/business-account-opening.tour.yaml"], port });

  try {
    await page.goto(server.baseUrl);
    await expectDiagramVisible(page);
    await expect(page.locator('[data-testid="diagram-container"] rect.task')).toHaveCount(9);
    await expect.poll(() => readFocusedLabels(page)).toEqual([]);

    await page.getByTestId("next-button").click();
    await expect.poll(() => readFocusedLabels(page)).toEqual(["Apply"]);

    await page.getByTestId("next-button").click();
    await expect.poll(() => readFocusedLabels(page)).toEqual(["Upload ownership documents"]);

    await page.getByTestId("next-button").click();
    await expect.poll(() => readFocusedLabels(page)).toEqual(["Compliance analyst"]);
    await expect(page.locator('[data-testid="diagram-container"] g[data-focus-context]')).toHaveCount(3);

    await page.getByTestId("previous-button").click();
    await expect.poll(() => readFocusedLabels(page)).toEqual(["Upload ownership documents"]);
    await expect(page.locator('[data-testid="diagram-container"] [data-focus-context]')).toHaveCount(0);
  } finally {
    await server.stop();
  }
});

/** Reads the drawn text, so a target mapped to the wrong shape fails the test. */
async function readFocusedLabels(page: Page): Promise<string[]> {
  return page.locator('[data-testid="diagram-container"] [data-focus-state="focused"]').evaluateAll((targets) =>
    targets
      .map((target) => (target.querySelector(".label") ?? target).textContent!.replace(/\s+/gu, " ").trim())
      .filter((label) => label !== "")
  );
}
