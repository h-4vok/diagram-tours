import type { KeyValueStorage } from "$lib/safe-storage";

export const RECENT_STORAGE_KEY = "diagram-tour:recent";
export const MAX_RECENT_SLUGS = 8;
/* More than the Recent list shows, so that a tour left halfway is still marked on the home page. */
export const MAX_STORED_VISITS = 100;

export interface TourVisit {
  slug: string;
  /** Last step the reader opened, counted from 1. */
  step: number;
}

export function readStoredVisits(storage: KeyValueStorage): TourVisit[] {
  const storedValue = storage.getItem(RECENT_STORAGE_KEY);

  return storedValue === null ? [] : parseVisits(storedValue);
}

function parseVisits(storedValue: string): TourVisit[] {
  try {
    const parsed: unknown = JSON.parse(storedValue);

    return Array.isArray(parsed) ? normalizeVisits(parsed) : [];
  } catch {
    return [];
  }
}

export function readRecentSlugs(visits: TourVisit[]): string[] {
  return visits.slice(0, MAX_RECENT_SLUGS).map((visit) => visit.slug);
}

/** Opening a tour without a step in the link keeps the step the reader had reached. */
export function rememberVisit(
  visits: TourVisit[],
  current: { slug: string; step: number | null }
): TourVisit[] {
  const { slug } = current;
  const previous = visits.find((visit) => visit.slug === slug) ?? { step: 1 };

  return normalizeVisits([{ slug, step: current.step ?? previous.step }, ...visits]);
}

export function writeStoredVisits(storage: KeyValueStorage, visits: TourVisit[]): void {
  storage.setItem(RECENT_STORAGE_KEY, JSON.stringify(visits));
}

function normalizeVisits(values: unknown[]): TourVisit[] {
  const visits = values.map(toVisit).filter((visit) => visit !== null);

  return visits
    .filter((visit, index) => visits.findIndex((other) => other.slug === visit.slug) === index)
    .slice(0, MAX_STORED_VISITS);
}

/* Earlier versions stored bare slugs. */
function toVisit(value: unknown): TourVisit | null {
  if (typeof value === "string") {
    return { slug: value, step: 1 };
  }

  return isVisit(value) ? { slug: value.slug, step: value.step } : null;
}

function isVisit(value: unknown): value is TourVisit {
  const visit = Object(value) as Partial<TourVisit>;

  return typeof visit.slug === "string" && Number.isInteger(visit.step);
}
