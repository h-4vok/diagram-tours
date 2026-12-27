import { expect, test } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { expectDiagramVisible } from "./smoke-test-helpers";
import { resolveSmokeServerPort } from "./smoke-port";
import { expectFocusWalk } from "./tour-walk";

test.setTimeout(60_000);

test("authored block tours focus blocks, groups, and connectors without moving the layout", async ({ page }, testInfo) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-block-${testInfo.workerIndex}` });
  const server = await startDevServer({ args: ["./examples/block/card-payment-hub.tour.yaml"], port });

  try {
    await page.goto(server.baseUrl);
    await expectDiagramVisible(page);
    const blocks = page.locator('[data-testid="diagram-container"] g.block > g.node');
    await expect(blocks).toHaveCount(12);
    await expect(blocks.locator("title")).toHaveCount(0);
    const readLayout = () => blocks.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("transform")));
    const layout = await readLayout();

    await expectFocusWalk(page, [
      [],
      ["channels"],
      ["intake"],
      ["core"],
      ["relationship-routing-to-limits-scores", "limits"],
      ["limits", "ledger", "relationship-limits-to-ledger-posts"],
      ["relationship-ledger-to-settlement-nightly-totals"],
      ["settlement", "relationship-settlement-to-acquirer-reconciles", "acquirer"]
    ]);
    expect(await readLayout()).toEqual(layout);
  } finally {
    await server.stop();
  }
});
