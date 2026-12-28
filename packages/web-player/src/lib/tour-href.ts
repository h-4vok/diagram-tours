import { resolve } from "$app/paths";

export function isStaticRuntime(): boolean {
  return import.meta.env.PUBLIC_DIAGRAM_TOUR_STATIC === "true" ||
    "__DIAGRAM_TOUR_DATA__" in globalThis;
}

/** A static build keeps the tour in the hash, so the host never needs rewrite rules. */
export function createTourHref(slug: string, stepNumber: number | null = null): string {
  const path = slug.split("/").map(encodeURIComponent).join("/") + createStepQuery(stepNumber);

  return isStaticRuntime() ? `#/${path}` : resolve(`/${path}`);
}

function createStepQuery(stepNumber: number | null): string {
  return stepNumber === null ? "" : `?step=${stepNumber}`;
}
