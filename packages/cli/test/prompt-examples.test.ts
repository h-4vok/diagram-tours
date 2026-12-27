import { describe, expect, it } from "vitest";

import { formatPromptExamples, GREENFIELD_PROMPT } from "../src/lib/prompt-examples.js";

describe("formatPromptExamples", () => {
  it("prints exactly three prompts that each point at the repository instructions", () => {
    const text = formatPromptExamples();

    expect(text.match(/^\d\. /gmu)).toEqual(["1. ", "2. ", "3. "]);
    expect(text.match(/Read `\.diagram-tours\/instructions\.md` first\./gu)).toHaveLength(3);
  });

  it("asks for three diagram suggestions before writing anything from scratch", () => {
    expect(GREENFIELD_PROMPT.join(" ")).toContain("Suggest 3 high-value diagrams");
    expect(formatPromptExamples()).toContain("diagram-tours serve <path> --open");
  });
});
