import { expect, test } from "@playwright/test";
import { expectDiagramVisible } from "./smoke-test-helpers";

test("long step text does not break the usable diagram area", async ({ page }) => {
  await page.goto("/flowchart/payments-platform-overview?step=4");

  await expectDiagramVisible(page);

  const stepTextBox = await page.getByTestId("step-text-container").boundingBox();
  const diagramBox = await page.getByTestId("diagram-container").boundingBox();
  const columnBox = await page.getByTestId("tour-column").boundingBox();

  assertLayoutBox(stepTextBox);
  assertLayoutBox(diagramBox);
  assertLayoutBox(columnBox);
  expect(diagramBox.height).toBeGreaterThan(300);
  expect(columnBox.x + columnBox.width).toBeLessThanOrEqual(diagramBox.x);
  expect(stepTextBox.x + stepTextBox.width).toBeLessThanOrEqual(columnBox.x + columnBox.width);
  await expect(page.getByTestId("step-text-container")).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId("next-button")).toBeInViewport({ ratio: 1 });
});

function assertLayoutBox(input: {
  height: number;
  width: number;
  x: number;
  y: number;
} | null): asserts input is {
  height: number;
  width: number;
  x: number;
  y: number;
} {
  expect(input).not.toBeNull();
}
