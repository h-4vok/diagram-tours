import type { ResolvedDiagramTourCollectionEntry } from "@diagram-tour/core";

import type { TourVisit } from "$lib/browse-recents";
import { DIAGRAM_FAMILIES, DIAGRAM_KINDS, type DiagramKind } from "$lib/diagram-kinds";

export interface HomeTour {
  kind: DiagramKind;
  /** Step the reader left the tour at, or null when it was never started or already finished. */
  resumeStep: number | null;
  slug: string;
  stepCount: number;
  title: string;
}

export interface HomeGroup {
  /** Null when there is nothing worth telling apart. */
  title: string | null;
  tours: HomeTour[];
}

/* Up to here one list is quicker to read than headings. */
const MAX_UNGROUPED_TOURS = 8;

/** With a single tour there is nothing to choose, so it opens instead of the home page. */
export function readOnlyEntry(
  entries: ResolvedDiagramTourCollectionEntry[]
): ResolvedDiagramTourCollectionEntry | null {
  return entries.length === 1 ? entries[0] : null;
}

export function createHomeGroups(
  entries: ResolvedDiagramTourCollectionEntry[],
  visits: TourVisit[]
): HomeGroup[] {
  const groups = groupEntries(entries);

  return groups.map(([title, members]) => ({
    title: groups.length > 1 ? title : null,
    tours: members.map((entry) => createHomeTour(entry, visits)).sort(compareTitles)
  }));
}

export function findTourToResume(groups: HomeGroup[], visits: TourVisit[]): HomeTour | null {
  const tours = groups.flatMap((group) => group.tours).filter((tour) => tour.resumeStep !== null);
  const latest = visits.find((visit) => tours.some((tour) => tour.slug === visit.slug));

  return tours.find((tour) => tour.slug === latest?.slug) ?? null;
}

export function formatStepCount(stepCount: number): string {
  return `${stepCount} step${stepCount === 1 ? "" : "s"}`;
}

export function readFolderLabel(sourcePath: string): string {
  return sourcePath.split("/").slice(0, -1).join(" / ");
}

function createHomeTour(entry: ResolvedDiagramTourCollectionEntry, visits: TourVisit[]): HomeTour {
  const stepCount = entry.tour.steps.length;

  return {
    kind: DIAGRAM_KINDS[entry.tour.diagram.type],
    resumeStep: readResumeStep(visits.find((visit) => visit.slug === entry.slug), stepCount),
    slug: entry.slug,
    stepCount,
    title: entry.title
  };
}

/* A stored step past the end belongs to an older version of the tour. */
function readResumeStep(visit: TourVisit | undefined, stepCount: number): number | null {
  return visit !== undefined && isUnfinished(visit.step, stepCount) ? visit.step : null;
}

function isUnfinished(step: number, stepCount: number): boolean {
  return step > 1 && step < stepCount;
}

function groupEntries(
  entries: ResolvedDiagramTourCollectionEntry[]
): [string, ResolvedDiagramTourCollectionEntry[]][] {
  if (entries.length <= MAX_UNGROUPED_TOURS) {
    return [["", entries]];
  }

  const folders = collectBy(entries, (entry) => readFolderLabel(entry.sourcePath) || "Top level");

  return isUsefulSplit(folders.length, entries.length) ? folders.sort(compareGroupNames) : groupByFamily(entries);
}

/* The author's folders say more than diagram types, unless almost every tour sits in a folder of its own. */
function isUsefulSplit(folderCount: number, entryCount: number): boolean {
  return folderCount > 1 && folderCount * 2 <= entryCount;
}

function groupByFamily(
  entries: ResolvedDiagramTourCollectionEntry[]
): [string, ResolvedDiagramTourCollectionEntry[]][] {
  const families = new Map(collectBy(entries, (entry) => DIAGRAM_KINDS[entry.tour.diagram.type].family));

  return DIAGRAM_FAMILIES.flatMap((family) => {
    const members = families.get(family);

    return members === undefined ? [] : [[family, members] as [string, ResolvedDiagramTourCollectionEntry[]]];
  });
}

function collectBy(
  entries: ResolvedDiagramTourCollectionEntry[],
  readKey: (entry: ResolvedDiagramTourCollectionEntry) => string
): [string, ResolvedDiagramTourCollectionEntry[]][] {
  const groups = new Map<string, ResolvedDiagramTourCollectionEntry[]>();

  for (const entry of entries) {
    groups.set(readKey(entry), [...(groups.get(readKey(entry)) ?? []), entry]);
  }

  return [...groups];
}

function compareTitles(left: HomeTour, right: HomeTour): number {
  return left.title.localeCompare(right.title, undefined, { sensitivity: "base" });
}

function compareGroupNames(left: [string, unknown], right: [string, unknown]): number {
  return left[0].localeCompare(right[0]);
}
