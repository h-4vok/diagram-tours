import { expect, test, type Page } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { resolveSmokeServerPort } from "./smoke-port";

const STEPS = [
  [],
  ["group-expenses"],
  ["employee", "transition-employee-to-submit-unlabeled", "submit"],
  ["transition-submit-to-receipt-include", "receipt"],
  ["manager", "approve"],
  ["escalate", "transition-escalate-to-approve-extend"],
  ["finance", "transition-approve-to-finance-unlabeled", "transition-reimburse-to-finance-unlabeled"],
  ["reimburse", "transition-reimburse-to-bank-unlabeled", "bank"]
] as const;

test("Use case actor, use case, boundary, and association targets follow the tour forward and back", async ({ page }) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-use-case` });
  const server = await startDevServer({ args: ["./examples/use-case"], port });

  try {
    await page.goto(server.baseUrl);
    await expect(page.locator('[data-testid="diagram-container"] svg').first()).toBeVisible();
    await walkForward(page);
    await walkBack(page);
  } finally {
    await server.stop();
  }
});

async function walkForward(page: Page): Promise<void> {
  await expectFocused(page, STEPS[0]);
  for (const keys of STEPS.slice(1)) {
    await page.getByTestId("next-button").click();
    await expectFocused(page, keys);
  }
}

async function walkBack(page: Page): Promise<void> {
  for (const keys of STEPS.slice(0, -1).reverse()) {
    await page.getByTestId("previous-button").click();
    await expectFocused(page, keys);
  }
}

async function expectFocused(page: Page, keys: readonly string[]): Promise<void> {
  const focused = page.locator('[data-testid="diagram-container"] [data-node-id][data-focus-state="focused"]');
  await expect.poll(() => focused.evaluateAll((elements) =>
    [...new Set(elements.map((element) => element.getAttribute("data-node-id")))].sort()
  )).toEqual([...keys].sort());
}
