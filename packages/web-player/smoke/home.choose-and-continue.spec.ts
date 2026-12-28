import { expect, test } from "@playwright/test";

test("the home page lists the tours, Back returns to it, and a started tour continues", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("theme-root")).toHaveAttribute("data-hydrated", "true");
  const tour = page.getByTestId("home-tour").filter({ hasText: "Payments Platform Overview" });

  await expect(tour).toContainText("Flowchart, 6 steps");
  await tour.click();
  await expect(page.getByText("Step 1 of 6")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/payments-platform-overview\?step=2$/);
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/payments-platform-overview\?step=3$/);

  await page.goBack();
  await expect(page.getByTestId("tour-home")).toBeVisible();
  await page.getByTestId("home-resume").click();
  await expect(page.getByTestId("step-count")).toHaveText("Step 3 of 6");

  await page.getByRole("link", { name: "diagram-tours" }).click();
  await expect(page.getByTestId("tour-home")).toBeVisible();
});
