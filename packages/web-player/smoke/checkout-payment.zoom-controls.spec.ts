import { expect, test } from "@playwright/test";
import {
  expectColumnToContainControls,
  expectDiagramVisible,
  readNodeAxisSize
} from "./smoke-test-helpers";

test("zoom controls resize the active diagram and return cleanly", async ({ page }) => {
  await page.goto("/flowchart/checkout-payment-flow");
  await expectDiagramVisible(page);
  await expectColumnToContainControls(page);
  await expect(page.getByTestId("zoom-out-button")).toBeVisible();
  await expect(page.getByTestId("zoom-fit-button")).toBeVisible();
  await expect(page.getByTestId("zoom-one-hundred-button")).toBeVisible();
  await expect(page.getByTestId("zoom-in-button")).toBeVisible();
  await expect
    .poll(() =>
      page.getByTestId("viewport-toolbar").evaluate((element) =>
        Array.from(element.children).map((child) => child.getAttribute("data-testid") ?? child.textContent?.trim())
      )
    )
    .toEqual(["zoom-value", "zoom-primary-controls", "zoom-one-hundred-button"]);

  await page.getByTestId("zoom-fit-button").click();
  await page.waitForTimeout(250);

  const fittedWidth = await readNodeAxisSize(page, "api_gateway", "width");

  await page.getByTestId("zoom-in-button").click();

  await expect.poll(async () => readNodeAxisSize(page, "api_gateway", "width")).toBeGreaterThan(
    fittedWidth * 1.1
  );

  await page.getByTestId("zoom-fit-button").click();
  await page.waitForTimeout(250);

  await expect.poll(async () => readNodeAxisSize(page, "api_gateway", "width")).toBeCloseTo(
    fittedWidth,
    0
  );

  await page.getByTestId("zoom-out-button").click();
  await expect.poll(async () => readNodeAxisSize(page, "api_gateway", "width")).toBeLessThan(
    fittedWidth * 0.95
  );

  await page.getByTestId("zoom-one-hundred-button").click();
  await page.waitForTimeout(250);

  await expect(page.getByTestId("zoom-value")).toContainText("100%");
});
