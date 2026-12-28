import { expect, test } from "@playwright/test";
import { expectDiagramVisible } from "./smoke-test-helpers";

test("selected steps keep a focused-node contract", async ({ page }) => {
  await page.goto("/flowchart/checkout-payment-flow");
  await expectDiagramVisible(page);

  await expect(page.locator('[data-testid="diagram-container"] [data-node-id="api_gateway"]')).toHaveAttribute(
    "data-focus-state",
    "focused"
  );
  await expect(page.locator('[data-testid="diagram-container"] [data-focus-state="focused"]')).toHaveCount(1);
  await expect(
    page.locator('[data-testid="diagram-container"] [data-node-id="validation_service"]')
  ).toHaveAttribute("data-step-target", "true");
  await expect(
    page.locator('[data-testid="diagram-container"] [data-node-id="validation_service"]')
  ).toHaveAttribute("data-focus-state", "dimmed");
});
