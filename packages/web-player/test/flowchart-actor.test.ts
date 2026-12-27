import { describe, expect, it } from "vitest";

import { annotateFlowchartElements } from "../src/lib/mermaid/flowchart";

describe("use case actors", () => {
  it("annotates icon-backed nodes, which Mermaid renders without the node class", () => {
    const container = document.createElement("div");
    container.innerHTML = '<svg><g class="icon-shape default" id="x-flowchart-agent-0"></g></svg>';

    annotateFlowchartElements(container, [{ id: "agent", kind: "node", label: "Agent" }]);

    expect(container.querySelector("g.icon-shape")?.getAttribute("data-node-id")).toBe("agent");
  });
});
