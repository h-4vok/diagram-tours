import type Mermaid from "mermaid";
import type { DiagramElement, ResolvedDiagram } from "@diagram-tour/core";
import type { FocusGroup } from "$lib/focus-group";

import { annotateArchitectureElements } from "./mermaid/architecture";
import { annotateBlockElements } from "./mermaid/block";
import { annotateC4Elements } from "./mermaid/c4";
import { annotateClassElements } from "./mermaid/class";
import { annotateEntityRelationshipElements } from "./mermaid/entity-relationship";
import { annotateFlowchartElements } from "./mermaid/flowchart";
import { ICON_PACKS } from "./mermaid/icon-packs";
import {
  annotateConnectorLabels,
  annotateFlowchartConnectors,
  ensureFlowchartConnectorsAnnotated,
  setConnectorContext
} from "./mermaid/flowchart-connectors";
import { setFocusGroupMetadata, setFocusState } from "./mermaid/focus-state";
import { setFocusContext } from "./mermaid/focus-context";
import { annotateGanttElements } from "./mermaid/gantt";
import { annotateGitGraphElements } from "./mermaid/git-graph";
import { annotateJourneyElements } from "./mermaid/journey";
import { addLabelPlates } from "./mermaid/label-plates";
import { annotateMindmapElements } from "./mermaid/mindmap";
import { annotatePacketElements } from "./mermaid/packet";
import { annotatePieElements } from "./mermaid/pie";
import { annotateQuadrantElements } from "./mermaid/quadrant";
import {
  type RenderedDiagramElement,
  createNodeClass,
  readDiagramElementId
} from "./mermaid/rendered-element";
import { normalizeRenderedSvg } from "./mermaid/rendered-svg";
import {
  annotateRequirementElements,
  normalizeRequirementEdgeIds,
  setRequirementRelationshipContext
} from "./mermaid/requirement";
import { annotateSankeyElements } from "./mermaid/sankey";
import { annotateSequenceElements, setSequenceEndpointContext } from "./mermaid/sequence";
import { annotateStateDiagramElements } from "./mermaid/state";
import { annotateTimelineElements } from "./mermaid/timeline";
import { MERMAID_FONT_FAMILY, applyZenUmlTheme, readMermaidThemeVariables } from "./mermaid/theme-variables";
import { annotateXyChartElements } from "./mermaid/xychart";
import { annotateZenUmlElements } from "./mermaid/zenuml";

/* Mermaid sizes boxes for the bold label, so a focused label never outgrows its box. */
const FOCUS_FONT_WEIGHT = 800;
const FONT_TIMEOUT_MS = 3000;
const COMMON_DIAGRAM_CONFIG = {
  c4: { c4ShapeMargin: 120, c4ShapePadding: 26 },
  sequence: { actorFontWeight: FOCUS_FONT_WEIGHT, messageFontWeight: FOCUS_FONT_WEIGHT },
  startOnLoad: false,
  theme: "base",
  themeCSS: `.nodeLabel, .label text, foreignObject { font-weight: ${FOCUS_FONT_WEIGHT}; }`
} as const;
const MERMAID_ERROR_MESSAGE = "Failed to render Mermaid diagram.";
type MermaidModule = { default: typeof Mermaid };

const DIAGRAM_ANNOTATORS = {
  architecture: annotateArchitectureElements,
  block: annotateBlockElements,
  c4: annotateC4Elements,
  classDiagram: annotateClassElements,
  erDiagram: annotateEntityRelationshipElements,
  flowchart: annotateFlowchartElements,
  gantt: annotateGanttElements,
  gitGraph: annotateGitGraphElements,
  journey: annotateJourneyElements,
  mindmap: annotateMindmapElements,
  packet: annotatePacketElements,
  pie: annotatePieElements,
  quadrantChart: annotateQuadrantElements,
  requirementDiagram: annotateRequirementElements,
  sankey: annotateSankeyElements,
  sequence: annotateSequenceElements,
  stateDiagram: annotateStateDiagramElements,
  timeline: annotateTimelineElements,
  xychart: annotateXyChartElements,
  zenuml: annotateZenUmlElements
} satisfies Record<
  ResolvedDiagram["type"],
  (container: HTMLElement, elements: DiagramElement[]) => void
>;

const DIAGRAM_CONFIGS: Partial<Record<ResolvedDiagram["type"], Record<string, unknown>>> = {
  // A fixed width keeps the time scale independent of the browser window.
  gantt: { gantt: { barGap: 6, barHeight: 22, fontSize: 14, leftPadding: 130, sectionFontSize: 15, topAxis: true, useWidth: 1200 } },
  // Section headers use diagramMarginX between actions, so both margins must match.
  journey: { journey: { diagramMarginX: 20, taskMargin: 20, width: 156 } },
  quadrantChart: {
    quadrantChart: {
      chartHeight: 480,
      chartWidth: 960,
      pointLabelFontSize: 14,
      pointRadius: 8,
      pointTextPadding: 14,
      quadrantLabelFontSize: 18,
      quadrantTextTopPadding: 12
    }
  },
  requirementDiagram: { fontSize: 14 },
  sankey: { sankey: { height: 860, useMaxWidth: false, width: 1900 } },
  xychart: { xyChart: { height: 440, width: 960 } }
};

let mermaidModulePromise: Promise<MermaidModule> | undefined;

export async function renderMermaidDiagram(input: {
  container: HTMLElement;
  diagram: ResolvedDiagram;
}): Promise<void> {
  const [mermaid] = await Promise.all([loadMermaid(), loadDiagramFont(input.diagram)]);

  mermaid.default.initialize({
    ...COMMON_DIAGRAM_CONFIG,
    ...DIAGRAM_CONFIGS[input.diagram.type],
    themeVariables: readMermaidThemeVariables(input.container, input.diagram)
  });

  const renderResult = await renderDiagramSource({
    mermaid,
    source: createRenderableDiagramSource(input.diagram),
    type: input.diagram.type
  });

  input.container.innerHTML = renderResult.svg;
  renderResult.bindFunctions?.(input.container);
  applyZenUmlTheme(input.container);
  normalizeRenderedSvg(input.container);
  annotateRenderedElements(input.container, input.diagram);
  annotateFlowchartConnectors(input.container, input.diagram);
  annotateConnectorLabels(input.container);
  addLabelPlates(input.container);
}

export function applyFocusState(input: {
  container: HTMLElement;
  focusGroup: FocusGroup;
}): void {
  const focusedElementIds = new Set(input.focusGroup.elementIds);
  const diagramElements = input.container.querySelectorAll<RenderedDiagramElement>(
    "[data-diagram-element-id], [data-node-id]"
  );

  ensureFlowchartConnectorsAnnotated(input.container);
  setFocusGroupMetadata(input.container, input.focusGroup);
  setConnectorContext(input.container, input.focusGroup);

  diagramElements.forEach((element) => {
    setFocusState({
      element,
      focusGroupMode: input.focusGroup.mode,
      isFocused: focusedElementIds.has(readDiagramElementId(element))
    });
  });
  setFocusContext(input.container, input.focusGroup);
  setRequirementRelationshipContext(input.container, input.focusGroup);
  setSequenceEndpointContext(input.container, input.focusGroup);
}

export function createRenderableDiagramSource(diagram: ResolvedDiagram): string {
  if (diagram.type !== "flowchart") {
    return diagram.source;
  }

  const classStatements = diagram.elements
    .filter((element) => element.kind === "node")
    .map((element) => createClassStatement(element.id));

  return `${diagram.source}\n${classStatements.join("\n")}`;
}

export function getMermaidErrorMessage(): string {
  return MERMAID_ERROR_MESSAGE;
}

/* Mermaid measures labels while it renders: with a fallback font the boxes would clip the real one. */
async function loadDiagramFont(diagram: ResolvedDiagram): Promise<void> {
  if ("fonts" in document) {
    const font = document.fonts.load(`${FOCUS_FONT_WEIGHT} 16px "${MERMAID_FONT_FAMILY}"`, diagram.source);

    // A blocked or slow font must not cost the reader the diagram, so it then renders with the system font.
    await Promise.race([font, waitForFontTimeout()]).catch(() => undefined);
  }
}

function waitForFontTimeout(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS));
}

async function loadMermaid(): Promise<MermaidModule> {
  mermaidModulePromise ??= loadMermaidWithZenUml();

  return mermaidModulePromise;
}

async function loadMermaidWithZenUml(): Promise<MermaidModule> {
  const [mermaid, zenuml] = await Promise.all([import("mermaid"), import("@mermaid-js/mermaid-zenuml")]);
  await mermaid.default.registerExternalDiagrams([zenuml.default]);
  mermaid.default.registerIconPacks(ICON_PACKS);
  return mermaid as MermaidModule;
}

function createRenderId(): string {
  return `diagram-tour-${crypto.randomUUID()}`;
}

async function renderDiagramSource(input: {
  mermaid: MermaidModule;
  source: string;
  type: ResolvedDiagram["type"];
}) {
  try {
    if (input.type === "requirementDiagram") {
      await normalizeRequirementEdgeIds(input.mermaid.default, input.source);
    }
    return await input.mermaid.default.render(createRenderId(), input.source);
  } catch (_error) {
    throw new Error(MERMAID_ERROR_MESSAGE);
  }
}

function annotateRenderedElements(container: HTMLElement, diagram: ResolvedDiagram): void {
  DIAGRAM_ANNOTATORS[diagram.type](container, diagram.elements);
}

function createClassStatement(nodeId: string): string {
  return `class ${nodeId} ${createNodeClass(nodeId)};`;
}
