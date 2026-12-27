import { expect, test, type Page } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { expectDiagramVisible } from "./smoke-test-helpers";
import { resolveSmokeServerPort } from "./smoke-port";

test.setTimeout(60_000);

test("authored timelines focus sections, events, and periods with their related cards", async ({ page }, testInfo) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-timeline-${testInfo.workerIndex}` });
  const server = await startDevServer({ args: ["./examples/timeline/open-banking-rollout.tour.yaml"], port });

  try {
    await page.goto(server.baseUrl);
    await expectDiagramVisible(page);
    await expect(page.locator('[data-testid="diagram-container"] .timeline-node')).toHaveCount(20);
    await expect.poll(() => readFocusedLabels(page)).toEqual([]);

    await page.getByTestId("next-button").click();
    await expect.poll(() => readFocusedLabels(page)).toEqual(["Compliance"]);

    await page.getByTestId("next-button").click();
    await expect.poll(() => readFocusedLabels(page)).toEqual(["Consent model approved"]);
    await expect(page.locator('[data-testid="diagram-container"] [data-focus-context]')).toHaveText(["2023 Q4"]);

    await page.getByTestId("previous-button").click();
    await expect.poll(() => readFocusedLabels(page)).toEqual(["Compliance"]);
    await expect(page.locator('[data-testid="diagram-container"] [data-focus-context]')).toHaveCount(5);
  } finally {
    await server.stop();
  }
});

/** Reads the drawn text, so a target mapped to the wrong card fails the test. */
async function readFocusedLabels(page: Page): Promise<string[]> {
  return page.locator('[data-testid="diagram-container"] [data-focus-state="focused"]').evaluateAll((cards) =>
    cards.map((card) => Array.from(card.querySelectorAll("tspan"), (line) => line.textContent!.trim()).join(" ").replace(/\s+/gu, " "))
  );
}
