import { expect, test, type Page } from "@playwright/test";
import { startDevServer } from "./dev-server";

test("issues panel presents a readable diagnostics hierarchy", async ({ page }) => {
  test.slow();
  const docsSlug = "docs/authoring-guide/start-with-stable-mermaid-ids";

  const server = await startDevServer({
    args: ["."],
    port: 4181,
  });

  try {
    await page.goto(`${server.baseUrl}/${docsSlug}?step=1`);
    await expect(page.getByTestId("theme-root")).toHaveAttribute("data-hydrated", "true");
    await expect(page).toHaveURL(new RegExp(`/${docsSlug.replaceAll("/", "\\/")}\\?step=1$`));

    await expect(page.getByTestId("diagnostics-trigger")).toBeVisible();
    await page.getByTestId("diagnostics-trigger").evaluate((element) => {
      (element as HTMLButtonElement).click();
    });

    await expect(page.getByTestId("diagnostics-panel")).toBeVisible();
    await expectPanelBesideDiagram(page);
    const diagnosticsGroup = page.getByTestId("diagnostics-group");
    const invalidTourGroup = diagnosticsGroup.filter({
      hasText: "packages/parser/test/fixtures/discovery/invalid-tour/invalid.tour.yaml"
    });
    const brokenTourGroup = diagnosticsGroup.filter({
      hasText: "packages/parser/test/fixtures/invalid-only/broken.tour.yaml"
    });
    const invalidTourItems = invalidTourGroup.getByTestId("diagnostics-item");
    const brokenTourItems = brokenTourGroup.getByTestId("diagnostics-item");

    await expect(diagnosticsGroup).toHaveCount(2);
    await expect(invalidTourGroup).toHaveCount(1);
    await expect(invalidTourItems).toHaveCount(2);
    await expect(invalidTourItems.nth(0)).toContainText('Step 1 focuses "missing_node", which is not in');
    await expect(invalidTourItems.nth(0).getByRole("button")).toHaveAccessibleName(
      "Copy reference packages/parser/test/fixtures/discovery/invalid-tour/invalid.tour.yaml:7:9"
    );
    await expect(invalidTourItems.nth(1)).toContainText('Step 1 mentions "{{missing_node}}", which is not in');
    await expect(invalidTourItems.nth(1).getByRole("button")).toHaveAccessibleName(
      "Copy reference packages/parser/test/fixtures/discovery/invalid-tour/invalid.tour.yaml:8:11"
    );
    await expect(brokenTourGroup).toHaveCount(1);
    await expect(brokenTourItems).toHaveCount(2);
    await expect(brokenTourItems.nth(0)).toContainText('Step 1 focuses "ghost", which is not in');
    await expect(brokenTourItems.nth(0).getByRole("button")).toHaveAccessibleName(
      "Copy reference packages/parser/test/fixtures/invalid-only/broken.tour.yaml:7:9"
    );
    await expect(brokenTourItems.nth(1)).toContainText('Step 1 mentions "{{ghost}}", which is not in');
    await expect(brokenTourItems.nth(1).getByRole("button")).toHaveAccessibleName(
      "Copy reference packages/parser/test/fixtures/invalid-only/broken.tour.yaml:8:11"
    );
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    await expect(page).toHaveURL(new RegExp(`/${docsSlug.replaceAll("/", "\\/")}\\?step=1$`));
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("diagnostics-panel")).toBeHidden();
    await expect(page.getByTestId("theme-root")).toHaveAttribute(
      "data-active-interaction-context",
      "diagram"
    );

    const canGoNext = await page.getByTestId("next-button").isEnabled();

    if (canGoNext) {
      await page.keyboard.press("ArrowRight");
      await expect(page).toHaveURL(new RegExp(`/${docsSlug.replaceAll("/", "\\/")}\\?step=2$`));
    } else {
      await expect(page.getByTestId("next-button")).toBeDisabled();
    }
  } finally {
    await server.stop();
  }
});

async function expectPanelBesideDiagram(page: Page): Promise<void> {
  const panel = await page.getByTestId("diagnostics-panel").boundingBox();
  const diagram = await page.getByTestId("diagram-shell").boundingBox();

  expect(diagram!.width).toBeGreaterThan(300);
  expect(diagram!.x + diagram!.width).toBeLessThanOrEqual(panel!.x + 1);
}
