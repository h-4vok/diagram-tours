import { expect, test } from "@playwright/test";

import { expectDiagramVisible } from "./smoke-test-helpers";
import { expectFocusWalk } from "./tour-walk";

test("sequence claims intake tour moves focus with the step text", async ({ page }) => {
  await page.goto("/sequence/claims-intake");
  await expectDiagramVisible(page);
  await expect(page.getByTestId("step-text-container")).toContainText("starts a claim");

  await expectFocusWalk(page, [
    ["customer", "start_claim"],
    ["fraud", "manual_review", "enqueue_adjuster"],
    ["status_update"]
  ]);

  await page.getByTestId("next-button").click();
  await expect(page).toHaveURL(/\/sequence\/claims-intake\?step=2$/);
  await expect(page.getByTestId("step-text-container")).toContainText("Fraud Service");

  await page.getByTestId("next-button").click();
  await expect(page).toHaveURL(/\/sequence\/claims-intake\?step=3$/);
  await expect(page.getByTestId("step-text-container")).toContainText("policy check and closure");
  await expect(page.locator('.messageText[data-node-id="status_update"]')).toBeInViewport({ ratio: 1 });
});
