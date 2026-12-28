import { expect, test } from "@playwright/test";

test("the keyboard reaches both ends of a tour and shows its shortcuts", async ({ page }) => {
  await page.goto("/flowchart/payments-platform-overview");
  await expect(page.getByTestId("theme-root")).toHaveAttribute("data-hydrated", "true");
  await page.keyboard.press("End");
  await expect(page.getByText("Step 6 of 6")).toBeVisible();

  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Home");
  await page.keyboard.press("Escape");
  // The browser hides the dialog a moment before it reports the close, and keys count again only after that.
  await expect(page.getByTestId("shortcuts-dialog")).toHaveCount(0);
  await expect(page.getByText("Step 6 of 6")).toBeVisible();

  await page.keyboard.press("Home");
  await expect(page.getByText("Step 1 of 6")).toBeVisible();
});
