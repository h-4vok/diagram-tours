import { expect, test, type Page } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { expectDiagramVisible } from "./smoke-test-helpers";
import { resolveSmokeServerPort } from "./smoke-port";

test.setTimeout(60_000);

test("authored Gantt tours move focus between sections, milestones, and tasks", async ({ page }, testInfo) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-gantt-${testInfo.workerIndex}` });
  const server = await startDevServer({ args: ["./examples/gantt/data-center-migration.tour.yaml"], port });

  try {
    await page.goto(server.baseUrl);
    await expectDiagramVisible(page);
    await expect(page.locator('[data-testid="diagram-container"] rect.task')).toHaveCount(13);
    await expect(page.locator('[data-testid="diagram-container"] .today')).toHaveCount(0);
    await expect.poll(() => readFocusedIds(page)).toEqual([]);

    await page.getByTestId("next-button").click();
    await expect.poll(() => readFocusedIds(page)).toEqual(["section-discovery"]);
    await expectSectionFrameAroundTasks(page);

    await page.getByTestId("next-button").click();
    await expect.poll(() => readFocusedIds(page)).toEqual(["plan-approved"]);

    await page.getByTestId("next-button").click();
    await expect.poll(() => readFocusedIds(page)).toEqual(["access", "network"]);
    await expect(page.locator('rect[data-node-id="network"]')).toHaveCSS("stroke-width", "4px");

    await page.getByTestId("previous-button").click();
    await expect.poll(() => readFocusedIds(page)).toEqual(["plan-approved"]);
  } finally {
    await server.stop();
  }
});

async function readFocusedIds(page: Page): Promise<string[]> {
  const ids = await page.locator('[data-testid="diagram-container"] [data-focus-state="focused"]')
    .evaluateAll((elements) => elements.map((element) => (element as SVGElement).dataset.nodeId as string));
  return [...new Set(ids)].sort();
}

async function expectSectionFrameAroundTasks(page: Page): Promise<void> {
  const frame = (await page.locator('.gantt-section-frame[data-node-id="section-discovery"]').boundingBox())!;
  for (const id of ["inventory", "mapping", "plan-approved"]) {
    const bar = (await page.locator(`rect[data-node-id="${id}"]`).boundingBox())!;
    expect(bar.y).toBeGreaterThanOrEqual(frame.y - 3);
    expect(bar.y + bar.height).toBeLessThanOrEqual(frame.y + frame.height + 3);
  }
}
