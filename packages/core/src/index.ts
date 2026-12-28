export interface TourStep {
  id?: string;
  focus: string[];
  text: string;
}

export interface DiagramTour {
  version: number;
  title: string;
  diagram: string;
  steps: TourStep[];
}

export type DiagramType = "flowchart" | "sequence" | "sankey" | "classDiagram" | "mindmap" | "stateDiagram" | "zenuml" | "c4" | "architecture" | "erDiagram" | "requirementDiagram" | "pie" | "quadrantChart" | "xychart" | "gantt" | "timeline" | "journey" | "block" | "packet" | "gitGraph";

export type DiagramElementKind = "node" | "participant" | "message" | "group" | "state" | "transition" | "attribute" | "relationship" | "junction";

export interface DiagramElement {
  id: string;
  kind: DiagramElementKind;
  label: string;
  renderId?: string;
  renderOrder?: number;
  renderIdentity?: string;
  renderTechnology?: string;
  renderParentId?: string;
  renderLinkType?: string;
  renderSourceCardinality?: string;
  renderSourceId?: string;
  renderLabel?: string;
  renderTargetCardinality?: string;
  renderTargetId?: string;
  renderSourcePort?: "T" | "B" | "L" | "R";
  renderTargetPort?: "T" | "B" | "L" | "R";
  renderSourceArrow?: boolean;
  renderTargetArrow?: boolean;
  renderSourceGroup?: boolean;
  renderTargetGroup?: boolean;
  renderMemberIds?: string[];
  /** Source values a chart mark carries, such as a pie slice value. */
  data?: Record<string, number | string>;
}

export interface DiagnosticLocation {
  column: number;
  line: number;
}

export interface TourDiagnostic {
  code: string | null;
  location: DiagnosticLocation | null;
  message: string;
}

export interface ResolvedDiagram {
  elements: DiagramElement[];
  path: string;
  source: string;
  type: DiagramType;
}

export interface ResolvedTourStep {
  focus: DiagramElement[];
  index: number;
  text: string;
}

export interface ResolvedDiagramTour {
  sourceKind: "authored" | "generated";
  version: number;
  title: string;
  diagram: ResolvedDiagram;
  steps: ResolvedTourStep[];
}

export interface ResolvedDiagramTourCollectionEntry {
  slug: string;
  sourcePath: string;
  title: string;
  tour: ResolvedDiagramTour;
}

export interface SkippedResolvedDiagramTour {
  diagnostics: TourDiagnostic[];
  sourceId: string;
  sourcePath: string;
}

export interface ResolvedDiagramTourCollection {
  entries: ResolvedDiagramTourCollectionEntry[];
  skipped: SkippedResolvedDiagramTour[];
}

export const SUPPORTED_TOUR_VERSION = 1;

export { summarizeCollection, summarizeTour } from "./page-summary.js";
export type { PageSummary } from "./page-summary.js";
