import { expect, test, type Page } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { expectDiagramVisible } from "./smoke-test-helpers";
import { resolveSmokeServerPort } from "./smoke-port";

test.setTimeout(60_000);

test("authored mindmaps focus root and nested topics without hiding the tree", async ({ page }, testInfo) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-${testInfo.workerIndex}` });
  const server = await startDevServer({ args: ["./packages/web-player/test/fixtures/mindmap/release-plan.tour.yaml"], port });

  try {
    await page.goto(server.baseUrl);
    await verifyMindmapLoaded(page);
    await verifyFocusSign(page);
    await verifyMindmapNavigation(page);
  } finally {
    await server.stop();
  }
});

async function verifyMindmapLoaded(page: Page): Promise<void> {
  await expectDiagramVisible(page);
  await expect(page.locator('[data-testid="diagram-container"] .mindmap-node')).toHaveCount(8);
  await expect(page.locator('[data-testid="diagram-container"] .mindmap-node title')).toHaveCount(0);
  await expect(page.locator('[data-testid="diagram-container"] .mindmap-node .nodeLabel p')).toHaveText([
    "Release plan",
    "Customer research",
    "Interviews",
    "Validate demand",
    "Design the solution",
    "Prototype",
    "Measure adoption",
    "Publish findings"
  ]);
  await expectFocusedTopic(page, "plan");
  await expect(page.locator('[data-testid="diagram-container"] [data-node-id="research"]')).toHaveCount(1);
  await expect(page.locator('[data-testid="diagram-container"] .edge')).toHaveCount(7);
  await expect(page.locator('[data-testid="diagram-container"] .edge[data-focus-state]')).toHaveCount(0);
}

async function verifyFocusSign(page: Page): Promise<void> {
  await expect.poll(() => readTopicColors(page)).toEqual({ fill: "rgb(255, 201, 23)", label: "rgb(17, 17, 17)" });
}

async function verifyMindmapNavigation(page: Page): Promise<void> {
  await page.getByTestId("next-button").click();
  await expect(page).toHaveURL(/\/release-plan\?step=2$/);
  await expectFocusedTopic(page, "research");
  await page.goto(page.url().replace("step=2", "step=4"));
  await expectFocusedTopic(page, "validation");
  await expect(page.locator('[data-testid="diagram-container"] .edge')).toHaveCount(7);
  await page.getByTestId("previous-button").click();
  await expect(page).toHaveURL(/\/release-plan\?step=3$/);
  await expectFocusedTopic(page, "mindmap-plan-research-interviews");
}

async function expectFocusedTopic(page: Page, id: string): Promise<void> {
  await expect(
    page.locator(`[data-testid="diagram-container"] .mindmap-node[data-node-id="${id}"]`)
  ).toHaveAttribute("data-focus-state", "focused");
}

async function readTopicColors(page: Page): Promise<{ fill: string; label: string }> {
  const root = page.locator('[data-testid="diagram-container"] .mindmap-node[data-node-id="plan"]');

  return {
    fill: await root.locator("circle").evaluate((element) => getComputedStyle(element).fill),
    label: await root.locator(".nodeLabel p").evaluate((element) => getComputedStyle(element).color)
  };
}
