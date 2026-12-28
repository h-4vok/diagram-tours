import type { DiagramType, ResolvedDiagramTourCollectionEntry } from "@diagram-tour/core";

import { normalizeSearchValue, searchEntry, type BrowseMatch, type BrowseSearchResult } from "$lib/browse-search";

export interface BrowsePaletteItem {
  diagramType: DiagramType;
  /** Text inside the tour that matched the search, or null when its name did. */
  match: BrowseMatch | null;
  slug: string;
  sourcePath: string;
  stepCount: number;
  title: string;
}

export interface BrowsePaletteSection {
  id: "favorites" | "recent" | "all";
  items: BrowsePaletteItem[];
  title: string;
}

export function buildBrowsePaletteSections(input: {
  entries: ResolvedDiagramTourCollectionEntry[];
  favoriteSlugs: string[];
  query: string;
  recentSlugs: string[];
}): BrowsePaletteSection[] {
  const sections = normalizeSearchValue(input.query).length === 0
    ? createBrowseSections(input)
    : [createSection("all", "Results", searchPaletteItems(input.entries, input.query))];

  return sections.filter((section) => section.items.length > 0);
}

export function flattenBrowsePaletteSections(sections: BrowsePaletteSection[]): BrowsePaletteItem[] {
  return sections.flatMap((section) => section.items);
}

export function readInitialBrowsePaletteSlug(input: {
  activeSlug: string | null;
  currentSlug: string | null;
  items: BrowsePaletteItem[];
}): string | null {
  return readPaletteSlugCandidate(input.items, [input.activeSlug, input.currentSlug]);
}

export function moveBrowsePaletteSlug(input: {
  activeSlug: string | null;
  direction: -1 | 1;
  items: BrowsePaletteItem[];
}): string | null {
  const nextIndex = readNextPaletteIndex(input);

  return input.items[nextIndex]?.slug ?? null;
}

function createBrowseSections(input: {
  entries: ResolvedDiagramTourCollectionEntry[];
  favoriteSlugs: string[];
  recentSlugs: string[];
}): BrowsePaletteSection[] {
  const items = new Map(input.entries.map((entry) => [entry.slug, toPaletteItem(entry, null)]));
  const favorites = takePaletteItems(items, input.favoriteSlugs);
  const recent = takePaletteItems(items, input.recentSlugs);

  return [
    createSection("favorites", "Favorites", sortPaletteItems(favorites)),
    createSection("recent", "Recent", recent),
    createSection("all", "All Diagrams", sortPaletteItems([...items.values()]))
  ];
}

/* Taking an item removes it, so no tour is listed in two sections. */
function takePaletteItems(items: Map<string, BrowsePaletteItem>, slugs: string[]): BrowsePaletteItem[] {
  return slugs.flatMap((slug) => {
    const item = items.get(slug);

    items.delete(slug);

    return item === undefined ? [] : [item];
  });
}

/* Title matches first, then path, then text inside the tour; by title within each. */
function searchPaletteItems(
  entries: ResolvedDiagramTourCollectionEntry[],
  query: string
): BrowsePaletteItem[] {
  return entries
    .map((entry) => ({ entry, result: searchEntry(entry, query) }))
    .filter((found): found is { entry: ResolvedDiagramTourCollectionEntry; result: BrowseSearchResult } =>
      found.result !== null
    )
    .sort((left, right) => left.result.rank - right.result.rank || compareTitles(left.entry, right.entry))
    .map(({ entry, result }) => toPaletteItem(entry, result.match));
}

function createSection(
  id: BrowsePaletteSection["id"],
  title: string,
  items: BrowsePaletteItem[]
): BrowsePaletteSection {
  return {
    id,
    items,
    title
  };
}

function sortPaletteItems(items: BrowsePaletteItem[]): BrowsePaletteItem[] {
  return [...items].sort(compareTitles);
}

function compareTitles(left: { title: string }, right: { title: string }): number {
  return left.title.localeCompare(right.title, undefined, { sensitivity: "base" });
}

function toPaletteItem(
  entry: ResolvedDiagramTourCollectionEntry,
  match: BrowseMatch | null
): BrowsePaletteItem {
  return {
    diagramType: entry.tour.diagram.type,
    match,
    slug: entry.slug,
    sourcePath: entry.sourcePath,
    stepCount: entry.tour.steps.length,
    title: entry.title
  };
}

function clampPaletteIndex(index: number, length: number): number {
  return Math.max(0, Math.min(length - 1, index));
}

function readPaletteSlugCandidate(items: BrowsePaletteItem[], candidates: Array<string | null>): string | null {
  if (items.length === 0) {
    return null;
  }

  return readMatchingPaletteSlug(items, candidates) ?? readFirstPaletteSlug(items);
}

function hasPaletteSlug(items: BrowsePaletteItem[], slug: string | null): slug is string {
  return slug !== null && items.some((item) => item.slug === slug);
}

function readActivePaletteIndex(items: BrowsePaletteItem[], activeSlug: string | null): number {
  const activeIndex = items.findIndex((item) => item.slug === activeSlug);

  return activeIndex === -1 ? 0 : activeIndex;
}

function readMatchingPaletteSlug(
  items: BrowsePaletteItem[],
  candidates: Array<string | null>
): string | null {
  return candidates.find((candidate) => hasPaletteSlug(items, candidate)) ?? null;
}

function readFirstPaletteSlug(items: BrowsePaletteItem[]): string {
  return items[0].slug;
}

function readNextPaletteIndex(input: {
  activeSlug: string | null;
  direction: -1 | 1;
  items: BrowsePaletteItem[];
}): number {
  if (input.items.length === 0) {
    return -1;
  }

  return clampPaletteIndex(
    readActivePaletteIndex(input.items, input.activeSlug) + input.direction,
    input.items.length
  );
}
