---
"diagram-tours": patch
"@diagram-tour/web-player": patch
---

Static builds: deep links now open the linked tour with its own steps (including paths with spaces), and
`<slug>/?step=N` pages redirect to the root player instead of duplicating it.
