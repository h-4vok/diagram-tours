import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { startDevServer } from "./dev-server";

test.setTimeout(120000);

test("an open tour follows its files as they are edited", async ({ page }) => {
  const root = await mkdtemp(resolve(tmpdir(), "diagram-tours-live-"));
  const save = (name: string, content: string) => writeFile(resolve(root, name), content);
  await save("flow.mmd", createDiagram("Draft"));
  await save("flow.tour.yaml", createTour(["One", "Two", "Three"]));
  await save("other.mmd", createDiagram("Other"));
  const server = await startDevServer({ args: [root], port: 4391 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  try {
    await page.goto(`${server.baseUrl}/flow?step=3`);
    await expect(diagram(page).getByText("Draft")).toBeVisible();
    await page.evaluate(() => { document.body.dataset.sameDocument = "true"; });

    await save("flow.tour.yaml", createTour(["One", "Two", "Three, edited"]));
    await expect(page.getByTestId("step-text")).toHaveText("Three, edited");
    await save("flow.mmd", createDiagram("Final"));
    await expect(diagram(page).getByText("Final")).toBeVisible();

    // Half-written: the page keeps the last good tour and says what is wrong.
    await save("flow.tour.yaml", "version: 1\ntitle: Flow\ndiagram: ./flow.mmd\nsteps:\n  - foc");
    await expect(page.getByTestId("diagnostics-count")).toHaveText("1");
    await expect(page.getByTestId("step-text")).toHaveText("Three, edited");

    // Editors that save by rename, with fewer steps than before.
    await save("flow.tour.yaml.tmp", createTour(["One", "Two, now the last"]));
    await rename(resolve(root, "flow.tour.yaml.tmp"), resolve(root, "flow.tour.yaml"));
    await expect(page.getByTestId("step-text")).toHaveText("Two, now the last");
    await expect(page.getByTestId("step-count")).toHaveText("Step 2 of 2");
    await expect(page).toHaveURL(/step=2/u);
    await expect(page.getByTestId("diagnostics-count")).toHaveText("0");

    await save("added.mmd", createDiagram("Added"));
    await rm(resolve(root, "other.mmd"));
    await page.getByTestId("search-hint-trigger").click();
    await expect(page.locator('[data-tour-slug="added"]').first()).toBeVisible();
    await expect(page.locator('[data-tour-slug="other"]')).toHaveCount(0);
    await page.keyboard.press("Escape");

    // Removing the open tour says so; bringing it back brings the page back.
    await rm(resolve(root, "flow.tour.yaml"));
    await rm(resolve(root, "flow.mmd"));
    await expect(page.getByRole("heading", { name: "Tour not found" })).toBeVisible();
    await save("flow.mmd", createDiagram("Restored"));
    await expect(diagram(page).getByText("Restored")).toBeVisible();

    await expect(page.locator("body")).toHaveAttribute("data-same-document", "true");
    expect(errors).toEqual([]);
  } finally {
    await server.stop();
    await rm(root, { recursive: true, force: true });
  }
});

function diagram(page: Page) {
  return page.getByTestId("diagram-stage-inner");
}

function createDiagram(label: string): string {
  return `flowchart LR\n  start[Start] --> finish[${label}]\n`;
}

function createTour(texts: string[]): string {
  const steps = texts.map((text) => `  - focus: [finish]\n    text: ${JSON.stringify(text)}`);

  return ["version: 1", "title: Flow", "diagram: ./flow.mmd", "steps:", ...steps, ""].join("\n");
}
