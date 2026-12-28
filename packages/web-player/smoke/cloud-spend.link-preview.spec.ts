import { expect, test } from "@playwright/test";

test("a tour link describes the tour without running JavaScript", async ({ request }) => {
  const html = await (await request.get("/pie/cloud-spend?step=3")).text();

  expect(html).toContain("<title>Where the cloud bill goes | Diagram Tour</title>");
  expect(html).toContain('<meta property="og:title" content="Where the cloud bill goes"/>');
  expect(html).toMatch(/<meta name="description" content="Finance asked for a 10% cut [^"]+ Guided tour, 7 steps\."\/>/u);
});
