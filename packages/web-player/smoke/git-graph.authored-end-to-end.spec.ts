import { expect, test } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { expectDiagramVisible } from "./smoke-test-helpers";
import { resolveSmokeServerPort } from "./smoke-port";
import { expectFocusWalk } from "./tour-walk";

test.setTimeout(60_000);

test("authored git graph tours focus commits with their tags, merges, cherry-picks, and branches", async ({ page }, testInfo) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-git-graph-${testInfo.workerIndex}` });
  const server = await startDevServer({ args: ["./examples/git-graph/mobile-release.tour.yaml"], port });

  try {
    await page.goto(server.baseUrl);
    await expectDiagramVisible(page);
    const diagram = page.getByTestId("diagram-container");
    await expect(diagram.locator(".commit-bullet[data-node-id]")).toHaveCount(11);
    await expect(diagram.locator('.tag-label[data-node-id="Store build"]')).toHaveText("v5.0.0");
    await expect(diagram.locator('.tag-label[data-node-id="Patch build"]')).toHaveText("v5.0.1");
    await expect(diagram.locator(".arrow[data-node-id]")).toHaveCount(0);
    await expect(diagram.locator("svg title")).toHaveCount(0);

    await expectFocusWalk(page, [
      [],
      ["branch-release/5.0"],
      ["Freeze", "Drop chat"],
      ["Login fix", "cherry-pick-Login fix-onto-release/5.0"],
      ["Store build"],
      ["branch-hotfix/crash", "Card check"],
      ["Patch build"],
      ["merge-release/5.0-into-main"]
    ]);
  } finally {
    await server.stop();
  }
});
