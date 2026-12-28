import { afterEach, describe, expect, it, vi } from "vitest";

import plugin from "../src/lib/mermaid/zenuml-static";

vi.mock("@mermaid-js/mermaid-zenuml/dist/mermaid-zenuml.min.js?url", () => ({
  default: "file:///site/assets/mermaid-zenuml.min.abc.js"
}));

const GLOBALS = globalThis as unknown as Record<string, unknown>;

afterEach(() => {
  delete GLOBALS["mermaid-zenuml"];
  document.head.innerHTML = "";
});

describe("static ZenUML plugin", () => {
  it("only detects ZenUML sources", () => {
    expect(plugin.detector("\nzenuml\nA.run()")).toBe(true);
    expect(plugin.detector("flowchart LR")).toBe(false);
  });

  it("loads the renderer from a classic script next to the root page", async () => {
    const definition = { diagram: {}, id: "zenuml" };
    const loading = plugin.loader();
    const script = document.head.querySelector("script");

    expect(script?.getAttribute("src")).toBe("./_app/immutable/assets/mermaid-zenuml.min.abc.js");
    expect(script?.type).toBe("");
    GLOBALS["mermaid-zenuml"] = { loader: async () => definition };
    script?.dispatchEvent(new Event("load"));

    await expect(loading).resolves.toBe(definition);
  });

  it("reports a renderer that is missing from the build", async () => {
    const loading = plugin.loader();

    document.head.querySelector("script")?.dispatchEvent(new Event("error"));

    await expect(loading).rejects.toThrow("Could not load ./_app/immutable/assets/mermaid-zenuml.min.abc.js.");
  });
});
