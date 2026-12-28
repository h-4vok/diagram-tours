import type { SkippedResolvedDiagramTour, TourDiagnostic } from "@diagram-tour/core";

export interface DiagnosticDisplayIssue {
  message: string;
  /** Where the problem is, in words, or null when the parser only knows the file. */
  place: string | null;
  /** path:line:column, the form editors open. */
  reference: string;
}

export interface DiagnosticDisplayGroup {
  issues: DiagnosticDisplayIssue[];
  path: string;
}

export function createDiagnosticDisplayGroups(
  skippedTours: SkippedResolvedDiagramTour[]
): DiagnosticDisplayGroup[] {
  return skippedTours.map(({ diagnostics, sourcePath }) => ({
    issues: diagnostics.map((diagnostic) => createDiagnosticDisplayIssue(sourcePath, diagnostic)),
    path: sourcePath
  }));
}

export function countDiagnosticIssues(groups: DiagnosticDisplayGroup[]): number {
  return groups.reduce((total, group) => total + group.issues.length, 0);
}

function createDiagnosticDisplayIssue(path: string, diagnostic: TourDiagnostic): DiagnosticDisplayIssue {
  const { location, message } = diagnostic;

  if (location === null) {
    return { message, place: null, reference: path };
  }

  return {
    message,
    place: `Line ${location.line}, column ${location.column}`,
    reference: `${path}:${location.line}:${location.column}`
  };
}
