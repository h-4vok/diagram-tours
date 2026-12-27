const LABEL_HIGHLIGHT_FILTER_ID = "diagram-tour-label-highlight";

/** SVG text has no background, so focused labels on colored marks get theirs from this filter. */
export function injectLabelHighlight(container: HTMLElement): void {
  container.querySelector("svg")?.insertAdjacentHTML(
    "afterbegin",
    [
      `<defs><filter id="${LABEL_HIGHLIGHT_FILTER_ID}" x="-4%" y="-12%" width="108%" height="124%">`,
      '<feFlood style="flood-color: var(--color-node-focus-fill)"></feFlood>',
      '<feComposite in="SourceGraphic" operator="over"></feComposite>',
      "</filter></defs>"
    ].join("")
  );
}
