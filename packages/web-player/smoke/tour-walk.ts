import { expect, type Page } from "@playwright/test";

/** Walks the open tour to its last step and back, checking the exact set of focused targets on the way. */
export async function expectFocusWalk(page: Page, focusByStep: string[][]): Promise<void> {
  await expectFocusedTargets(page, focusByStep[0]!);
  for (const focus of focusByStep.slice(1)) {
    await page.getByTestId("next-button").click();
    await expectFocusedTargets(page, focus);
  }
  for (const focus of focusByStep.slice(0, -1).reverse()) {
    await page.getByTestId("previous-button").click();
    await expectFocusedTargets(page, focus);
  }
}

async function expectFocusedTargets(page: Page, ids: string[]): Promise<void> {
  await expect
    .poll(() =>
      page
        .locator('[data-testid="diagram-container"] [data-focus-state="focused"]:not([data-diagram-element-auxiliary])')
        .evaluateAll((elements) => [...new Set(elements.map((element) => element.getAttribute("data-node-id")))].sort())
    )
    .toEqual([...ids].sort());
}
