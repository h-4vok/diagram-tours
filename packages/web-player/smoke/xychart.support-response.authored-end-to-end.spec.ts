import { expect, test, type Page } from "@playwright/test";

import { expectDiagramVisible } from "./smoke-test-helpers";

test("authored XY chart tours move focus between series and points", async ({ page }) => {
  await page.goto("/xychart/support-response");
  await expectDiagramVisible(page);
  await expect(page.locator(".plot rect")).toHaveCount(8);
  await expect(page.locator(".plot circle")).toHaveCount(16);
  await expect(page.locator(".xychart-legend")).toHaveText(["Average reply", "Contract limit", "Same month, 2025"]);
  await expectFocus(page, [], []);

  await page.getByTestId("next-button").click();
  await expectFocus(page, ["series-contract-limit"], []);
  await expect(page.locator('.plot [data-focus-state="focused"] path')).toHaveCSS("stroke", "rgb(179, 54, 31)");

  await page.getByTestId("next-button").click();
  await expectFocus(page, [
    "point-average-reply-jan", "point-average-reply-feb", "point-average-reply-mar"
  ], ["6.2", "6.8", "7.1"]);
  await expect(page.locator('.plot rect[data-focus-state="focused"]').first()).toHaveCSS("fill", "rgb(11, 92, 173)");

  await page.getByTestId("previous-button").click();
  await expectFocus(page, ["series-contract-limit"], []);

  await page.goto("/xychart/support-response?step=5");
  await expectFocus(page, ["point-average-reply-may", "point-same-month-2025-may"], ["13.2", "6.3"]);
});

async function expectFocus(page: Page, markIds: string[], values: string[]): Promise<void> {
  await expect.poll(() => page.locator('.plot [data-focus-state="focused"]').evaluateAll(
    (marks) => marks.map((mark) => mark.getAttribute("data-node-id"))
  )).toEqual(markIds);
  await expect(page.locator(".xychart-values text:visible")).toHaveText(values);
}
