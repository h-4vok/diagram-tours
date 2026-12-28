import { render } from "@testing-library/svelte";
import { expect, it } from "vitest";

import PageMetadata from "../src/lib/page-metadata.svelte";

it("puts the summary in the title and in every preview tag", () => {
  render(PageMetadata, { summary: { description: 'Say "hi" & <go>.', title: "Flow" } });

  expect(document.title).toBe("Flow | Diagram Tour");
  for (const name of ["description", "og:description", "twitter:description"]) {
    expect(readMeta(name)).toBe('Say "hi" & <go>.');
  }
  expect(readMeta("og:title")).toBe("Flow");
  expect(readMeta("twitter:title")).toBe("Flow");
});

function readMeta(name: string): string | null | undefined {
  return document.head.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute("content");
}
