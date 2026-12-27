import { expect, test, type Page } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { resolveSmokeServerPort } from "./smoke-port";

const STEPS = [
  [],
  ["customer", "transition-customer-to-capture-basket", "capture"],
  ["transition-capture-to-orders-new-order", "orders"],
  ["transition-capture-to-authorise-amount-due", "authorise"],
  ["transition-authorise-to-gateway-card-token", "gateway", "transition-gateway-to-authorise-approval-code"],
  ["orders"],
  ["transition-fulfil-to-stock-reserved-units", "stock"],
  ["fulfil", "transition-fulfil-to-warehouse-pick-list", "warehouse"]
] as const;

test("Data flow process, entity, store, and flow targets follow the tour forward and back", async ({ page }) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-data-flow` });
  const server = await startDevServer({ args: ["./examples/data-flow"], port });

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
