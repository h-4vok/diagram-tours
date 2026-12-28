import { expect, test } from "@playwright/test";

test("search finds text inside a tour and opens the step that has it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("theme-root")).toHaveAttribute("data-hydrated", "true");
  await page.keyboard.press("/");
  await page.keyboard.type("shared database");

  await expect(page.getByRole("option")).toHaveCount(1);
  await expect(page.getByTestId("browse-match")).toContainText("Step 5:");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/open-banking-rollout\?step=5$/);
  await expect(page.getByTestId("step-text")).toContainText("shared database");
});
