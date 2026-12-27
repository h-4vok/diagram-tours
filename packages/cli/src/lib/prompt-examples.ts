const READ_FIRST = "Read `.diagram-tours/instructions.md` first.";

export const GREENFIELD_PROMPT = [
  READ_FIRST,
  "This repository has no Mermaid diagrams yet. Suggest 3 high-value diagrams we should have, one line",
  "each on what a reader would learn. Do not write files until I pick one. Then write the Mermaid",
  "source and a short sibling *.tour.yaml, run `diagram-tours validate`, and preview it with",
  "`diagram-tours serve <path> --open`."
];

const PROMPTS = [
  {
    title: "Find the best diagrams to start with",
    lines: [
      READ_FIRST,
      "Look for Mermaid diagrams in this repository, including fenced blocks in Markdown files.",
      "Recommend at most 3 that would benefit from a guided tour, say which to start with and why,",
      "and preview it with `diagram-tours serve <path> --open`. Do not write tours yet."
    ]
  },
  {
    title: "Create a first tour from an existing diagram",
    lines: [
      READ_FIRST,
      "Write a `*.tour.yaml` for <path to diagram>. You can scaffold it with `diagram-tours init <path>`.",
      "Keep it to 4-8 short steps for someone who is new to this system.",
      "Run `diagram-tours validate <tour file>`, then preview it with `diagram-tours serve <tour file> --open`."
    ]
  },
  { title: "Start from zero (no diagrams yet)", lines: GREENFIELD_PROMPT }
];

export function formatPromptExamples(): string {
  return PROMPTS.map((prompt, index) =>
    `${index + 1}. ${prompt.title}\n\n${formatPrompt(prompt.lines)}`
  ).join("\n");
}

export function formatPrompt(lines: string[]): string {
  return lines.map((line) => `   ${line}\n`).join("");
}
