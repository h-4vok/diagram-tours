import { expect, test } from "@playwright/test";
import { expectColumnToContainControls, expectDiagramVisible, readDiagramScrollPosition } from "./smoke-test-helpers";

test("desktop minimap stays visible and tracks the focused step", async ({ page }) => {
  await page.goto("/flowchart/checkout-payment-flow");
  await expectDiagramVisible(page);
  await expect(page.getByTestId("minimap-shell")).toBeVisible();
  await expect(page.getByTestId("minimap-surface")).toBeVisible();
  await expectColumnToContainControls(page);
  expect(await page.getByTestId("minimap-edge-marker").count()).toBeGreaterThan(0);
  expect(await page.getByTestId("minimap-node-marker").count()).toBeGreaterThan(3);
  await expect(page.getByTestId("minimap-focus-marker")).toHaveCount(1);

  await page.getByTestId("next-button").click();
  await expect(page).toHaveURL(/\/flowchart\/checkout-payment-flow\?step=2$/);
  await page.getByTestId("next-button").click();
  await expect(page.getByTestId("step-text-container")).toContainText("merchant-side transaction state");
  await expect(page.getByTestId("minimap-focus-marker")).toHaveCount(2);

  await page.goto("/flowchart/payments-platform-overview?step=1");
  await expectDiagramVisible(page);
  const viewportRect = (await page.getByTestId("minimap-viewport-rect").boundingBox())!;
  const start = await readDiagramScrollPosition(page);
  await page.mouse.move(viewportRect.x + 10, viewportRect.y + 10);
  await page.mouse.down();
  await page.mouse.move(viewportRect.x - 20, viewportRect.y + 35, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await readDiagramScrollPosition(page)).scrollTop).toBeGreaterThan(start.scrollTop + 50);
  expect((await readDiagramScrollPosition(page)).scrollLeft).toBeLessThan(start.scrollLeft - 50);
});
