import { expect, test, type Page } from "@playwright/test";

import { expectDiagramVisible } from "./smoke-test-helpers";

test("authored pie tours move focus between arcs and legend entries", async ({ page }) => {
  await page.goto("/pie/cloud-spend");
  await expectDiagramVisible(page);
  await expect(page.locator(".pieCircle")).toHaveCount(6);
  await expect(page.locator(".legend")).toHaveCount(7);
  await expect(page.locator(".slice")).toHaveText(["41%", "27%", "14%", "10%", "6%"]);
  await expectFocus(page, []);

  await page.getByTestId("next-button").click();
  await expectFocus(page, ["pieCircle Compute", "slice Compute", "legend Compute"]);
  await expect(page.locator('.pieCircle[data-focus-state="focused"]')).toHaveCSS("fill", "rgb(11, 92, 173)");
  await expect(page.locator('.legend[data-focus-state="dimmed"] text').first()).toHaveCSS("opacity", "1");

  await page.getByTestId("next-button").click();
  await expectFocus(page, [
    "pieCircle Compute", "pieCircle Databases", "slice Compute", "slice Databases", "legend Compute", "legend Databases"
  ]);

  await page.getByTestId("previous-button").click();
  await expectFocus(page, ["pieCircle Compute", "slice Compute", "legend Compute"]);

  await page.goto("/pie/cloud-spend?step=6");
  await expectFocus(page, ["pieCircle Support plan", "legend Support plan", "legend Sandbox accounts"]);
});

async function expectFocus(page: Page, expected: string[]): Promise<void> {
  await expect.poll(() => page.locator('[data-testid="diagram-container"] [data-focus-state="focused"]').evaluateAll(
    (elements) => elements.map((element) => `${element.getAttribute("class")} ${element.getAttribute("data-node-id")}`)
  )).toEqual(expected);
}
