import { expect, test, type Page } from "@playwright/test";

import { expectDiagramVisible } from "./smoke-test-helpers";

test("authored quadrant tours move focus between regions and points", async ({ page }) => {
  await page.goto("/quadrant/platform-backlog");
  await expectDiagramVisible(page);
  await expect(page.locator(".data-point")).toHaveCount(8);
  await expect(page.locator(".labels text")).toHaveText(["Low effort", "High effort", "Low value", "High value"]);
  await expectFocus(page, []);

  await page.getByTestId("next-button").click();
  await expectFocus(page, ["Do this quarter"]);

  await page.getByTestId("next-button").click();
  await expectFocus(page, ["Audit log export", "Partner single sign-on"]);
  await expect(page.locator('.data-point[data-focus-state="focused"] circle').first()).toHaveCSS("fill", "rgb(11, 92, 173)");
  await expect(page.locator('.data-point[data-focus-state="dimmed"] text').first()).toHaveCSS("opacity", "1");

  await page.getByTestId("previous-button").click();
  await expectFocus(page, ["Do this quarter"]);

  await page.goto("/quadrant/platform-backlog?step=6");
  await expectFocus(page, ["Drop", "SOAP API rewrite", "Custom report builder"]);
});

async function expectFocus(page: Page, labels: string[]): Promise<void> {
  // The visible text proves that the key landed on the mark Mermaid drew for it.
  await expect(page.locator('[data-testid="diagram-container"] g[data-focus-state="focused"] > text')).toHaveText(labels);
}
