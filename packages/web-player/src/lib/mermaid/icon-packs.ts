// Mermaid ships no icon sets: without a registered pack, use-case actors render as "?".
// Only the actor glyph is bundled; add icons here as diagrams need them.
const PERSON = {
  body: '<circle cx="12" cy="7" r="4.5" fill="currentColor"/><path fill="currentColor" d="M3 22c0-5 4-8.5 9-8.5s9 3.5 9 8.5z"/>'
};

export const ICON_PACKS = [
  { name: "fa", icons: { prefix: "fa", width: 24, height: 24, icons: { user: PERSON, "fa-user": PERSON } } }
];
