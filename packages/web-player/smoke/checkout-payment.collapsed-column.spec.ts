import { expect, test } from "@playwright/test";
import { expectDiagramVisible } from "./smoke-test-helpers";

test("the tour column stays collapsed across visits and can be restored", async ({ page }) => {
  await page.goto("/flowchart/checkout-payment-flow");
  await expectDiagramVisible(page);
  await page.getByRole("button", { name: "Hide tour steps" }).click();
  await page.reload();
  await expectDiagramVisible(page);

  await expect(page.getByTestId("step-timeline")).toHaveCount(0);
  await expect(page.getByTestId("minimap-shell")).toHaveCount(0);
  await expect(page.getByTestId("tour-column").getByTestId("viewport-toolbar")).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Reset zoom to 100%" }).click();
  await expect(page.getByTestId("zoom-value")).toHaveText("100%");
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByTestId("zoom-value")).toHaveText("125%");
  await page.getByRole("button", { name: "Zoom out" }).click();
  await page.getByRole("button", { name: "Fit diagram to view" }).click();
  await expect(page.getByTestId("zoom-value")).not.toHaveText("100%");
  await page.getByTestId("next-button").click();
  await expect(page).toHaveURL(/\/flowchart\/checkout-payment-flow\?step=2$/);

  await page.getByRole("button", { name: "Show tour steps" }).click();
  await expect(page.getByTestId("step-timeline")).toBeVisible();
  await expect(page.getByTestId("minimap-shell")).toBeVisible();
});
