import type { ResolvedDiagramTourCollectionEntry } from "@diagram-tour/core";

import { DIAGRAM_KINDS } from "$lib/diagram-kinds";

export interface BrowseMatch {
  after: string;
  before: string;
  /** Null when the text is in the diagram but no step focuses it. */
  stepNumber: number | null;
  text: string;
}

export interface BrowseSearchResult {
  match: BrowseMatch | null;
  /** Lower comes first. */
  rank: number;
}

interface Passage {
  lowerText: string;
  stepNumber: number | null;
  text: string;
}

interface SearchIndex {
  names: string;
  passages: Passage[];
  title: string;
}

const RANKS = { fuzzy: 3, name: 1, passage: 2, title: 0 };
const EXCERPT_LEAD = 24;
/* Entries never change once loaded, so each one is prepared once and typing stays fast. */
const searchIndexes = new WeakMap<ResolvedDiagramTourCollectionEntry, SearchIndex>();

/** Finds the query in the title, then the path and diagram type, then the steps and diagram labels. */
export function searchEntry(
  entry: ResolvedDiagramTourCollectionEntry,
  query: string
): BrowseSearchResult | null {
  const index = readSearchIndex(entry);
  const normalizedQuery = normalizeSearchValue(query);

  return searchNames(index, normalizedQuery) ??
    searchPassages(index, normalizedQuery) ??
    searchFuzzy(index, normalizedQuery);
}

export function normalizeSearchValue(value: string): string {
  return value.trim().toLowerCase();
}

function searchNames(index: SearchIndex, query: string): BrowseSearchResult | null {
  if (index.title.includes(query)) {
    return { match: null, rank: RANKS.title };
  }

  return index.names.includes(query) ? { match: null, rank: RANKS.name } : null;
}

function searchPassages(index: SearchIndex, query: string): BrowseSearchResult | null {
  const passage = index.passages.find((item) => item.lowerText.includes(query));

  return passage === undefined ? null : { match: createMatch(passage, query), rank: RANKS.passage };
}

function searchFuzzy(index: SearchIndex, query: string): BrowseSearchResult | null {
  return matchesFuzzyQuery(`${index.title} ${index.names}`, query) ? { match: null, rank: RANKS.fuzzy } : null;
}

function createMatch(passage: Passage, query: string): BrowseMatch {
  const start = passage.lowerText.indexOf(query);
  const end = start + query.length;

  return {
    after: passage.text.slice(end),
    before: createExcerptLead(passage.text.slice(0, start)),
    stepNumber: passage.stepNumber,
    text: passage.text.slice(start, end)
  };
}

/* The row shows one line, so a match deep in the text starts near it, at a whole word. */
function createExcerptLead(text: string): string {
  return text.length <= EXCERPT_LEAD ? text : `…${text.slice(-EXCERPT_LEAD).replace(/^\S*\s/u, "")}`;
}

function readSearchIndex(entry: ResolvedDiagramTourCollectionEntry): SearchIndex {
  const index = searchIndexes.get(entry) ?? createSearchIndex(entry);

  searchIndexes.set(entry, index);

  return index;
}

function createSearchIndex(entry: ResolvedDiagramTourCollectionEntry): SearchIndex {
  const { diagram, steps } = entry.tour;

  return {
    names: `${entry.slug} ${entry.sourcePath} ${DIAGRAM_KINDS[diagram.type].label}`.toLowerCase(),
    passages: [
      ...steps.flatMap((step) => [
        createPassage(step.text, step.index),
        ...step.focus.map((element) => createPassage(element.label, step.index))
      ]),
      ...diagram.elements.map((element) => createPassage(element.label, null))
    ],
    title: entry.title.toLowerCase()
  };
}

function createPassage(source: string, stepNumber: number | null): Passage {
  const text = source.replace(/<br\s*\/?>/giu, " ").replaceAll("`", "").replace(/\s+/gu, " ").trim();

  return { lowerText: text.toLowerCase(), stepNumber, text };
}

function matchesFuzzyQuery(haystack: string, query: string): boolean {
  if (!shouldUseFuzzyQuery(query)) {
    return false;
  }

  return haystack.split(/[^a-z0-9]+/u).some((token) => hasFuzzyOrderedMatch(token, query));
}

function shouldUseFuzzyQuery(query: string): boolean {
  return query.length <= 4 && !query.includes(" ");
}

function hasFuzzyOrderedMatch(haystack: string, query: string): boolean {
  let haystackIndex = 0;

  return Array.from(query).every((character) => {
    const nextIndex = haystack.indexOf(character, haystackIndex);

    if (nextIndex === -1) {
      return false;
    }

    haystackIndex = nextIndex + 1;

    return true;
  });
}
