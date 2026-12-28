import type { ResolvedDiagramTour, ResolvedDiagramTourCollectionEntry } from "./index.js";

/** What a shared link says about a page, as plain text. */
export interface PageSummary {
  description: string;
  title: string;
}

const SITE_TITLE = "Diagram Tours";
/* Chat apps and search engines cut longer descriptions at a place of their own choosing. */
const MAX_LEAD_LENGTH = 160;
const LINE_BREAK_PATTERN = /<br\s*\/?>/giu;

export function summarizeTour(tour: ResolvedDiagramTour): PageSummary {
  const lead = shortenText(readPlainText(tour.steps[0].text));

  return {
    description: `${lead} Guided tour, ${formatCount(tour.steps.length, "step")}.`,
    title: readPlainText(tour.title)
  };
}

/** A site with a single tour is that tour. */
export function summarizeCollection(entries: ResolvedDiagramTourCollectionEntry[]): PageSummary {
  return entries.length === 1 ? summarizeTour(entries[0].tour) : summarizeSite(entries);
}

function summarizeSite(entries: ResolvedDiagramTourCollectionEntry[]): PageSummary {
  const titles = entries.map((entry) => readPlainText(entry.title)).join(", ");

  return {
    description: entries.length === 0
      ? "Guided tours over Mermaid diagrams."
      : shortenText(`${formatCount(entries.length, "guided tour")}: ${titles}`),
    title: SITE_TITLE
  };
}

function readPlainText(text: string): string {
  return text.replace(LINE_BREAK_PATTERN, " ").replaceAll("`", "").replace(/\s+/gu, " ").trim();
}

function shortenText(text: string): string {
  const characters = [...text];

  return characters.length <= MAX_LEAD_LENGTH
    ? text
    : `${characters.slice(0, MAX_LEAD_LENGTH).join("").replace(/[\s,.;:]+\S*$/u, "")}…`;
}

function formatCount(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
