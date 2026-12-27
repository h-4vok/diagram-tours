import type {
  DiagramElement,
  DiagramTour,
  DiagramType,
  ResolvedDiagramTour,
  TourStep
} from "@diagram-tour/core";

import type { DiagramModel } from "./parser-contracts.js";
import { createBlockDiagramModel } from "./block-diagram-model.js";
import { createClassDiagramModel } from "./class-diagram-model.js";
import { createC4DiagramModel } from "./c4-diagram-model.js";
import { createArchitectureDiagramModel } from "./architecture-diagram-model.js";
import { createFlowchartDiagramModel } from "./flowchart-diagram-model.js";
import { createGitGraphDiagramModel } from "./git-graph-diagram-model.js";
import { createEntityRelationshipDiagramModel } from "./entity-relationship-diagram-model.js";
import { createRequirementDiagramModel } from "./requirement-diagram-model.js";
import { createGanttDiagramModel } from "./gantt-diagram-model.js";
import { createJourneyDiagramModel } from "./journey-diagram-model.js";
import { createMindmapDiagramModel } from "./mindmap-diagram-model.js";
import { createPacketDiagramModel } from "./packet-diagram-model.js";
import { createPieDiagramModel } from "./pie-diagram-model.js";
import { createQuadrantDiagramModel } from "./quadrant-diagram-model.js";
import { createSankeyDiagramModel } from "./sankey-diagram-model.js";
import { createSequenceDiagramModel } from "./sequence-diagram-model.js";
import { createStateDiagramModel } from "./state-diagram-model.js";
import { createTimelineDiagramModel } from "./timeline-diagram-model.js";
import { createZenUmlDiagramModel } from "./zenuml-diagram-model.js";
import { createXyChartModel } from "./xy-chart-model.js";
import {
  createStepFieldMessage,
  invariant,
  normalizePath,
  type TourContext
} from "./tour-context.js";

const NODE_REFERENCE_PATTERN = /{{\s*([^{}]+?)\s*}}/g;
const SEQUENCE_DIAGRAM_PATTERN = /^[ \t]*sequenceDiagram\b/u;
const MINDMAP_DIAGRAM_PATTERN = /^[ \t]*mindmap\b/u;
const STATE_DIAGRAM_PATTERN = /^[ \t]*stateDiagram-v2\b/u;
const CLASS_DIAGRAM_PATTERN = /^[ \t]*classDiagram\b/u;
const SANKEY_DIAGRAM_PATTERN = /^[ \t]*sankey-beta\b/u;
const ZENUML_DIAGRAM_PATTERN = /^[ \t]*zenuml\b/u;
const ENTITY_RELATIONSHIP_DIAGRAM_PATTERN = /^[ \t]*erDiagram\b/u;
const REQUIREMENT_DIAGRAM_PATTERN = /^[ \t]*requirementDiagram\b/iu;
const GANTT_DIAGRAM_PATTERN = /^[ \t]*gantt\b/u;
const TIMELINE_DIAGRAM_PATTERN = /^[ \t]*timeline\b/u;
const JOURNEY_DIAGRAM_PATTERN = /^[ \t]*journey\b/u;
const FLOWCHART_DIAGRAM_PATTERN = /^[ \t]*(?:flowchart|graph)\b/u;
const C4_DIAGRAM_PATTERN = /^[ \t]*C4(?:Context|Container|Component|Dynamic|Deployment)\b/u;
const ARCHITECTURE_DIAGRAM_PATTERN = /^[ \t]*architecture-beta\b/u;
const PIE_DIAGRAM_PATTERN = /^[ \t]*pie\b/u;
const QUADRANT_DIAGRAM_PATTERN = /^[ \t]*quadrantChart\b/u;
const XY_CHART_PATTERN = /^[ \t]*xychart(?:-beta)?\b/u;
const BLOCK_DIAGRAM_PATTERN = /^[ \t]*block(?:-beta)?(?=\s|$)/u;
const PACKET_DIAGRAM_PATTERN = /^[ \t]*packet(?:-beta)?(?=\s|$)/u;
const GIT_GRAPH_DIAGRAM_PATTERN = /^[ \t]*gitGraph\b/u;
const MINDMAP_FRONTMATTER_PATTERN = /^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/u;
const MINDMAP_DIRECTIVE_PATTERN = /%%\{[\s\S]*?\}%%/gu;
const DIAGRAM_MODEL_FACTORIES = {
  architecture: createArchitectureDiagramModelAdapter,
  block: createBlockDiagramModel,
  c4: createC4DiagramModelAdapter,
  classDiagram: createClassDiagramDiagramModel,
  erDiagram: createEntityRelationshipDiagramModelAdapter,
  requirementDiagram: createRequirementDiagramModelAdapter,
  flowchart: createFlowchartDiagramModelAdapter,
  gantt: createGanttDiagramModelAdapter,
  gitGraph: createGitGraphDiagramModel,
  journey: createJourneyDiagramModelAdapter,
  mindmap: createMindmapDiagramModelAdapter,
  packet: createPacketDiagramModel,
  pie: createPieDiagramModelAdapter,
  quadrantChart: createQuadrantDiagramModelAdapter,
  sankey: createSankeyDiagramModelAdapter,
  sequence: createSequenceDiagramModel,
  stateDiagram: createStateDiagramModel,
  timeline: createTimelineDiagramModelAdapter,
  xychart: createXyChartModelAdapter,
  zenuml: createZenUmlDiagramModel
} satisfies Record<DiagramType, (source: string, context: TourContext) => DiagramModel>;
const DIAGRAM_TYPE_PATTERNS = [
  [ARCHITECTURE_DIAGRAM_PATTERN, "architecture"],
  [C4_DIAGRAM_PATTERN, "c4"],
  [FLOWCHART_DIAGRAM_PATTERN, "flowchart"],
  [CLASS_DIAGRAM_PATTERN, "classDiagram"],
  [MINDMAP_DIAGRAM_PATTERN, "mindmap"],
  [SEQUENCE_DIAGRAM_PATTERN, "sequence"],
  [STATE_DIAGRAM_PATTERN, "stateDiagram"],
  [SANKEY_DIAGRAM_PATTERN, "sankey"],
  [ZENUML_DIAGRAM_PATTERN, "zenuml"],
  [ENTITY_RELATIONSHIP_DIAGRAM_PATTERN, "erDiagram"],
  [REQUIREMENT_DIAGRAM_PATTERN, "requirementDiagram"],
  [PIE_DIAGRAM_PATTERN, "pie"],
  [QUADRANT_DIAGRAM_PATTERN, "quadrantChart"],
  [XY_CHART_PATTERN, "xychart"],
  [GANTT_DIAGRAM_PATTERN, "gantt"],
  [TIMELINE_DIAGRAM_PATTERN, "timeline"],
  [JOURNEY_DIAGRAM_PATTERN, "journey"],
  [BLOCK_DIAGRAM_PATTERN, "block"],
  [PACKET_DIAGRAM_PATTERN, "packet"],
  [GIT_GRAPH_DIAGRAM_PATTERN, "gitGraph"]
] as const;

type ElementIndex = Map<string, DiagramElement>;

export function createDiagramModel(source: string, context: TourContext): DiagramModel {
  const type = detectDiagramType(source);

  return DIAGRAM_MODEL_FACTORIES[type](source, context);
}

export function resolveLoadedTour(input: {
  context: TourContext;
  diagramPath: string;
  diagramSource: string;
  rawTour: DiagramTour;
}): ResolvedDiagramTour {
  const diagramModel = createDiagramModel(input.diagramSource, input.context);
  const elementIndex = createElementIndex(diagramModel.elements, diagramModel.type);

  return {
    sourceKind: "authored",
    version: input.rawTour.version,
    title: input.rawTour.title,
    diagram: createResolvedDiagram(input.diagramPath, diagramModel),
    steps: resolveLoadedTourSteps(input.rawTour.steps, {
      context: input.context,
      diagramType: diagramModel.type,
      elementIndex
    })
  };
}

export function createGeneratedSteps(
  elements: DiagramElement[],
  title: string
): ResolvedDiagramTour["steps"] {
  return [
    {
      focus: [],
      index: 1,
      text: `Overview of ${title}.`
    },
    ...elements.map((element, index) => ({
      focus: [element],
      index: index + 2,
      text: `Focus on ${element.label}.`
    }))
  ];
}

export function createResolvedDiagram(
  diagramPath: string,
  model: DiagramModel
): ResolvedDiagramTour["diagram"] {
  return {
    elements: model.elements,
    path: normalizePath(diagramPath),
    source: model.renderSource,
    type: model.type
  };
}

export function createElementIndex(
  elements: DiagramElement[],
  diagramType: DiagramType
): Map<string, DiagramElement> {
  const index = new Map(elements.map((element) => [element.id, element]));

  if (diagramType !== "sankey") {
    return index;
  }

  elements.forEach((element) => {
    if (!index.has(element.label)) {
      index.set(element.label, element);
    }
  });

  return index;
}

export function createUnknownElementMessage(input: {
  context: TourContext;
  diagramType: DiagramType;
  elementId: string;
  kind: "focus" | "text";
  stepIndex: number;
}): string {
  return createStepFieldMessage(
    input,
    input.kind,
    `references unknown Mermaid ${readUnknownElementTarget(input.diagramType)} "${input.elementId}"`
  );
}

export function readTextReferenceIds(text: string): string[] {
  return [...text.matchAll(NODE_REFERENCE_PATTERN)].map((match) => match[1]);
}

function detectDiagramType(source: string): DiagramType {
  const cleanedSource = source
    .replace(/^\uFEFF/u, "")
    .replace(MINDMAP_FRONTMATTER_PATTERN, "")
    .replace(MINDMAP_DIRECTIVE_PATTERN, "");
  return cleanedSource
    .split(/\r?\n/u)
    .map((line) => DIAGRAM_TYPE_PATTERNS.find(([pattern]) => pattern.test(line))?.[1])
    .find((type) => type !== undefined) ?? "flowchart";
}

function createClassDiagramDiagramModel(source: string, context: TourContext): DiagramModel {
  return createClassDiagramModel(source, context);
}

function createC4DiagramModelAdapter(source: string): DiagramModel {
  return createC4DiagramModel(source);
}

function createArchitectureDiagramModelAdapter(source: string): DiagramModel {
  return createArchitectureDiagramModel(source);
}

function createFlowchartDiagramModelAdapter(source: string): DiagramModel {
  return createFlowchartDiagramModel(source);
}

function createMindmapDiagramModelAdapter(source: string): DiagramModel {
  return createMindmapDiagramModel(source);
}

function createSankeyDiagramModelAdapter(source: string): DiagramModel {
  return createSankeyDiagramModel(source);
}

function createEntityRelationshipDiagramModelAdapter(source: string): DiagramModel {
  return createEntityRelationshipDiagramModel(source);
}

function createRequirementDiagramModelAdapter(source: string): DiagramModel {
  return createRequirementDiagramModel(source);
}

function createPieDiagramModelAdapter(source: string): DiagramModel {
  return createPieDiagramModel(source);
}

function createQuadrantDiagramModelAdapter(source: string): DiagramModel {
  return createQuadrantDiagramModel(source);
}

function createXyChartModelAdapter(source: string): DiagramModel {
  return createXyChartModel(source);
}

function createGanttDiagramModelAdapter(source: string): DiagramModel {
  return createGanttDiagramModel(source);
}

function createTimelineDiagramModelAdapter(source: string): DiagramModel {
  return createTimelineDiagramModel(source);
}

function createJourneyDiagramModelAdapter(source: string): DiagramModel {
  return createJourneyDiagramModel(source);
}

function resolveLoadedTourSteps(
  steps: TourStep[],
  input: {
    context: TourContext;
    diagramType: DiagramType;
    elementIndex: ElementIndex;
  }
): ResolvedDiagramTour["steps"] {
  return steps.map((step, index) =>
    resolveTourStep({
      context: input.context,
      diagramType: input.diagramType,
      elementIndex: input.elementIndex,
      step,
      stepIndex: index + 1
    })
  );
}

function resolveTourStep(input: {
  context: TourContext;
  diagramType: DiagramType;
  elementIndex: ElementIndex;
  step: TourStep;
  stepIndex: number;
}) {
  return {
    index: input.stepIndex,
    focus: resolveFocusElements(input),
    text: resolveTextReferences(input)
  };
}

function resolveFocusElements(input: {
  context: TourContext;
  diagramType: DiagramType;
  elementIndex: ElementIndex;
  step: TourStep;
  stepIndex: number;
}): DiagramElement[] {
  return input.step.focus.map((elementId) =>
    resolveElement({
      elementId,
      elementIndex: input.elementIndex,
      message: createUnknownElementMessage({
        context: input.context,
        diagramType: input.diagramType,
        elementId,
        kind: "focus",
        stepIndex: input.stepIndex
      })
    })
  );
}

function resolveTextReferences(input: {
  context: TourContext;
  diagramType: DiagramType;
  elementIndex: ElementIndex;
  step: TourStep;
  stepIndex: number;
}): string {
  return input.step.text.replaceAll(NODE_REFERENCE_PATTERN, (_match, elementId: string) =>
    resolveElement({
      elementId,
      elementIndex: input.elementIndex,
      message: createUnknownElementMessage({
        context: input.context,
        diagramType: input.diagramType,
        elementId,
        kind: "text",
        stepIndex: input.stepIndex
      })
    }).label
  );
}

function resolveElement(input: {
  elementId: string;
  elementIndex: ElementIndex;
  message: string;
}): DiagramElement {
  const element = input.elementIndex.get(input.elementId);

  invariant(element !== undefined, input.message);

  return element;
}

function readUnknownElementTarget(diagramType: DiagramType): string {
  const targets: Partial<Record<DiagramType, string>> = {
    architecture: "architecture service, group, junction, or connection key",
    c4: "C4 person, system, container, component, deployment, boundary, or relationship key",
    block: "block ID or connector key",
    gitGraph: "commit ID, branch-<name>, or generated commit key",
    packet: "packet key or field-<name> key",
    flowchart: "node ID, group key, or transition key",
    erDiagram: "entity ID, attribute key, or relationship key",
    gantt: "Gantt task ID, derived task key, or section key",
    sequence: "participant or message id",
    journey: "journey actor, section, or action key",
    mindmap: "mindmap topic key",
    pie: "pie slice label",
    quadrantChart: "quadrant chart point label or quadrant-<1-4> key",
    requirementDiagram: "requirement ID or relationship key",
    stateDiagram: "state or transition key",
    sankey: "node label",
    timeline: "timeline section, period, or event key",
    xychart: "XY chart series-<name> or point-<series>-<x value> key",
    zenuml: "ZenUML actor, interaction, or block key"
  };

  return targets[diagramType] ?? "node id";
}
