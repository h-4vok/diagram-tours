---
"diagram-tours": minor
"@diagram-tour/parser": minor
---

Clearer command line: help works for every command, `diagram-tours <path>` serves that path, and every command shows
relative paths and the next command to run. `validate` prints file, line, and column with a plain sentence and the valid
IDs, and the `Issues` panel shows the same message. `serve` lists ready and skipped tours. `build` names the broken file
and hides its tool output unless the build fails.
