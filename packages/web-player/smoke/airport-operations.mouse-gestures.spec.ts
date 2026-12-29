import { expect, test, type Page } from "@playwright/test";
import { expectDiagramVisible, readDiagramScrollPosition } from "./smoke-test-helpers";

const NODE = '[data-node-id="aircraft_ready"]';

test.beforeEach(async ({ page }) => {
  await page.goto("/flowchart/airport-operations?step=6");
  // This spec runs first, so it also waits for the cold start of the server and the browser.
  await expect(page.getByTestId("theme-root")).toHaveAttribute("data-hydrated", "true", { timeout: 20_000 });
  await expectDiagramVisible(page);
  await expect(page.getByTestId("zoom-value")).toHaveText("100%");
  await expect(page.locator(NODE)).toBeInViewport({ ratio: 1 });
});

test("Ctrl and the wheel zoom at the pointer and leave the page zoom alone", async ({ page }) => {
  const before = await readNodeCenter(page);

  await page.mouse.move(before.x, before.y);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, 100);
  await expect(page.getByTestId("zoom-value")).toHaveText("82%");
  await page.mouse.wheel(0, 100);
  await page.keyboard.up("Control");
  await expect(page.getByTestId("zoom-value")).toHaveText("67%");

  const after = await readNodeCenter(page);

  expect(Math.abs(after.x - before.x)).toBeLessThan(3);
  expect(Math.abs(after.y - before.y)).toBeLessThan(3);
});

test("dragging moves the diagram with the mouse, and does not open the step of the node under it", async ({ page }) => {
  const before = await readNodeCenter(page);
  const scroll = await readDiagramScrollPosition(page);

  await page.mouse.move(before.x, before.y);
  await page.mouse.down();
  await page.mouse.move(before.x - 120, before.y - 80, { steps: 5 });
  await page.mouse.up();

  const after = await readNodeCenter(page);

  expect(await readDiagramScrollPosition(page)).not.toEqual(scroll);
  expect(Math.abs(after.x - (before.x - 120))).toBeLessThan(3);
  expect(Math.abs(after.y - (before.y - 80))).toBeLessThan(3);
  await expect(page.getByTestId("node-step-chooser")).toHaveCount(0);
  await expect(page).toHaveURL(/step=6$/);

  await page.mouse.click(after.x, after.y);
  await expect(page.getByTestId("node-step-chooser")).toBeVisible();

  await page.mouse.down();
  await page.mouse.move(after.x + 60, after.y + 40, { steps: 3 });
  await page.mouse.up();
  await expect(page.getByTestId("node-step-chooser")).toHaveCount(0);
});

test("the next step stays readable after zooming out to look around", async ({ page }) => {
  await page.mouse.move(900, 450);
  await page.keyboard.down("Control");
  for (let turn = 0; turn < 15; turn += 1) {
    await page.mouse.wheel(0, 100);
  }
  await page.keyboard.up("Control");
  await expect(page.getByTestId("zoom-value")).toHaveText("10%");

  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("step-count")).toHaveText("Step 7 of 10");
  await expect(page.getByTestId("zoom-value")).toHaveText("50%");
});

test("dragging the map does not measure or redraw the whole diagram", async ({ page }) => {
  const frame = await page.getByTestId("minimap-viewport-rect").boundingBox();

  expect(frame).not.toBeNull();
  await page.evaluate(() => {
    const original = SVGPathElement.prototype.getPointAtLength;

    document.body.dataset.pathReads = "0";
    SVGPathElement.prototype.getPointAtLength = function (distance) {
      document.body.dataset.pathReads = String(Number(document.body.dataset.pathReads) + 1);

      return original.call(this, distance);
    };
  });

  const scroll = await readDiagramScrollPosition(page);

  await page.mouse.move(frame!.x + frame!.width / 2, frame!.y + frame!.height / 2);
  await page.mouse.down();
  await page.mouse.move(frame!.x + frame!.width / 2 + 20, frame!.y + frame!.height / 2 + 20, { steps: 10 });
  await page.mouse.up();

  await expect.poll(() => readDiagramScrollPosition(page)).not.toEqual(scroll);
  await expect(page.locator("body")).toHaveAttribute("data-path-reads", "0");
});

async function readNodeCenter(page: Page): Promise<{ x: number; y: number }> {
  return page.locator(NODE).evaluate((element) => {
    const rect = element.getBoundingClientRect();

    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  });
}
