import { expect, test, type Page } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { resolveSmokeServerPort } from "./smoke-port";

const INK = "rgb(17, 17, 17)";
const WHITE = "rgb(255, 255, 255)";

test("text colors set by the author survive at rest, dimmed, and focused", async ({ page }, testInfo) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-${testInfo.workerIndex}` });
  const server = await startDevServer({
    args: ["./packages/web-player/test/fixtures/author-colors/author-colors.tour.yaml"],
    port
  });

  try {
    await page.goto(server.baseUrl);
    await expectLabelColors(page);
    await expect.poll(() => readLabelColor(page, "plain")).toBe(INK);

    await page.getByTestId("next-button").click();
    await expect(page.locator('g.node[data-node-id="dark"]')).toHaveAttribute("data-focus-state", "focused");
    await expect(page.locator('g.node[data-node-id="styled"]')).toHaveAttribute("data-focus-state", "dimmed");
    await expectLabelColors(page);
  } finally {
    await server.stop();
  }
});

test("text stays readable where the theme repaints an author's background", async ({ page }, testInfo) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-${testInfo.workerIndex}` });
  const server = await startDevServer({ args: ["./packages/web-player/test/fixtures/author-colors"], port });

  try {
    await page.goto(`${server.baseUrl}/author-colors`);
    await expect.poll(() => readTextColor(page, ".cluster-label p")).toBe(INK);

    await page.goto(`${server.baseUrl}/author-colors-er`);
    await expect.poll(() => readTextColor(page, '[data-diagram-element-kind="node"] p')).toBe(INK);

    await page.goto(`${server.baseUrl}/author-colors-block`);
    await expect.poll(() => readTextColor(page, '[data-node-id="dark"] p')).toBe(WHITE);
    await page.getByTestId("next-button").click();
    await expect(page.locator('[data-node-id="dark"]').first()).toHaveAttribute("data-focus-state", "focused");
    await expect.poll(() => readTextColor(page, '[data-node-id="dark"] p')).toBe(WHITE);

    await page.goto(`${server.baseUrl}/author-colors-state`);
    await expect.poll(() => readTextColor(page, ".cluster-label p")).toBe(INK);
  } finally {
    await server.stop();
  }
});

async function readTextColor(page: Page, selector: string): Promise<string> {
  return page.locator(`[data-testid="diagram-container"] ${selector}`).first()
    .evaluate((element) => getComputedStyle(element).color);
}

async function expectLabelColors(page: Page): Promise<void> {
  await expect.poll(() => readLabelColor(page, "dark")).toBe(WHITE);
  await expect.poll(() => readLabelColor(page, "styled")).toBe(WHITE);
}

async function readLabelColor(page: Page, id: string): Promise<string> {
  return page.locator(`g.node[data-node-id="${id}"] .nodeLabel p`).evaluate((label) => getComputedStyle(label).color);
}
