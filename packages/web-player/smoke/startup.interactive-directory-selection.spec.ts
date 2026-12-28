import { expect, test } from "@playwright/test";
import { expectBrowseSearchEmpty, expectBrowseSearchMatch, openBrowse } from "./smoke-test-helpers";
import { startDevServer } from "./dev-server";

test("interactive directory selection matches examples-only startup", async ({ page }) => {
  const server = await startDevServer({
    args: ["./examples"],
    port: 4178,
  });

  try {
    await openBrowse(page, `${server.baseUrl}/flowchart/payments-platform-overview`);

    await expect(page.getByTestId("preview-target-notice")).toHaveCount(0);
    await expect(page.getByTestId("diagnostics-trigger")).toBeVisible();
    await expect(page.getByTestId("diagnostics-count")).toHaveText("0");
    await expectBrowseSearchEmpty(page, "alpha");
    await expectBrowseSearchEmpty(page, "no-such-tour-should-match-nothing");
    await expectBrowseSearchMatch(page, "platform", "Payments Platform Overview");
    await expectBrowseSearchMatch(page, "sequence", "Order Sequence");
    await expectBrowseSearchMatch(page, "sequence", "Claims Intake Sequence");
  } finally {
    await server.stop();
  }
});
