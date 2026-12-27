import { expect, test } from "@playwright/test";

import { startDevServer } from "./dev-server";
import { expectDiagramVisible } from "./smoke-test-helpers";
import { resolveSmokeServerPort } from "./smoke-port";
import { expectFocusWalk } from "./tour-walk";

test.setTimeout(60_000);

test("authored packet tours focus the packet and its fields, including fields split over two rows", async ({ page }, testInfo) => {
  const port = await resolveSmokeServerPort({ worktreePath: `${process.cwd()}-packet-${testInfo.workerIndex}` });
  const server = await startDevServer({ args: ["./examples/packet/smart-meter-frame.tour.yaml"], port });

  try {
    await page.goto(server.baseUrl);
    await expectDiagramVisible(page);
    const diagram = page.getByTestId("diagram-container");
    await expect(diagram.locator(".packetBlock")).toHaveCount(11);
    await expect(diagram.locator('.packetBlock[data-node-id="field-cumulative-energy-wh"]')).toHaveCount(2);
    await expect(diagram.locator(".packetByte[data-node-id]")).toHaveCount(0);
    await expect(diagram.locator("svg title")).toHaveCount(0);

    await expectFocusWalk(page, [
      [],
      ["packet"],
      ["field-version", "field-message-type", "field-frame-length"],
      ["field-meter-serial-number"],
      ["field-status", "field-retries"],
      ["field-sequence-number"],
      ["field-cumulative-energy-wh"],
      ["field-authentication-code"]
    ]);
  } finally {
    await server.stop();
  }
});
