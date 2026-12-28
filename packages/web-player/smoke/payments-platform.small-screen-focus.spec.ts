import { expect, test, type Page } from "@playwright/test";

const FOCUS = ["traffic_router", "checkout_orchestrator", "order_service"];

test("a phone shows every focused element, one by one when they do not fit together", async ({ page }) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/flowchart/payments-platform-overview?step=2");
  const status = page.getByTestId("focus-stepper-status");

  for (const [index, id] of FOCUS.entries()) {
    await expect(status).toContainText(`${index + 1} of 3`);
    await expect.poll(() => isInsideDiagram(page, id)).toBe(true);
    await page.getByRole("button", { name: "Next focused element" }).press("Enter");
  }
  await expect(status).toContainText("1 of 3");
  await expect(page.getByTestId("step-count")).toHaveText("Step 2 of 6");

  // The control stays when the steps are hidden, and leaves with the step that needed it.
  await page.getByRole("button", { name: "Hide tour steps" }).click();
  await expect(status).toBeVisible();
  await page.getByTestId("previous-button").click();
  await expect(status).toHaveCount(0);
  await expect.poll(() => isInsideDiagram(page, "edge_gateway")).toBe(true);

  // Turned on its side, the phone keeps the same promise.
  await page.setViewportSize({ height: 390, width: 844 });
  await page.getByTestId("next-button").click();
  await expect(status).toContainText("1 of 3");
  await expect.poll(() => isInsideDiagram(page, FOCUS[0]!)).toBe(true);
});

function isInsideDiagram(page: Page, id: string): Promise<boolean> {
  return page.getByTestId("diagram-container").evaluate((container, nodeId) => {
    const outer = container.getBoundingClientRect();
    const inner = container.querySelector(`[data-node-id="${nodeId}"]`)!.getBoundingClientRect();

    return [
      inner.left >= outer.left,
      inner.right <= outer.right,
      inner.top >= outer.top,
      inner.bottom <= outer.bottom
    ].every(Boolean);
  }, id);
}
