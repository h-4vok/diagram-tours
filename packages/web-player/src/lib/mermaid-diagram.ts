import type Mermaid from "mermaid";
import type { DiagramElement, ResolvedDiagram } from "@diagram-tour/core";
import type { FocusGroup } from "$lib/focus-group";

import { annotateArchitectureElements } from "./mermaid/architecture";
import { annotateC4Elements } from "./mermaid/c4";
import { annotateClassElements } from "./mermaid/class";
import { annotateEntityRelationshipElements } from "./mermaid/entity-relationship";
import { annotateFlowchartElements } from "./mermaid/flowchart";
import {
  annotateConnectorLabels,
  annotateFlowchartConnectors,
  ensureFlowchartConnectorsAnnotated,
  setConnectorContext
} from "./mermaid/flowchart-connectors";
import { setFocusGroupMetadata, setFocusState } from "./mermaid/focus-state";
import { annotateMindmapElements } from "./mermaid/mindmap";
import {
  type RenderedDiagramElement,
  createNodeClass,
  readDiagramElementId
} from "./mermaid/rendered-element";
import { injectNodeGradients, normalizeRenderedSvg } from "./mermaid/rendered-svg";
import {
  annotateRequirementElements,
  normalizeRequirementEdgeIds,
  setRequirementRelationshipContext
} from "./mermaid/requirement";
import { annotateSankeyElements } from "./mermaid/sankey";
import { annotateSequenceElements } from "./mermaid/sequence";
import { annotateStateDiagramElements } from "./mermaid/state";
import { applyZenUmlTheme, readMermaidThemeVariables } from "./mermaid/theme-variables";
import { annotateZenUmlElements } from "./mermaid/zenuml";

const MERMAID_ERROR_MESSAGE = "Failed to render Mermaid diagram.";
type MermaidModule = { default: typeof Mermaid };

const DIAGRAM_ANNOTATORS = {
  architecture: annotateArchitectureElements,
  c4: annotateC4Elements,
  classDiagram: annotateClassElements,
  erDiagram: annotateEntityRelationshipElements,
  flowchart: annotateFlowchartElements,
  mindmap: annotateMindmapElements,
  requirementDiagram: annotateRequirementElements,
  sankey: annotateSankeyElements,
  sequence: annotateSequenceElements,
  stateDiagram: annotateStateDiagramElements,
  zenuml: annotateZenUmlElements
} satisfies Record<
  ResolvedDiagram["type"],
  (container: HTMLElement, elements: DiagramElement[]) => void
>;

let mermaidModulePromise: Promise<MermaidModule> | undefined;

export async function renderMermaidDiagram(input: {
  container: HTMLElement;
  diagram: ResolvedDiagram;
}): Promise<void> {
  const mermaid = await loadMermaid();

  mermaid.default.initialize({
    ...readMermaidDiagramConfig(input.diagram),
    startOnLoad: false,
    theme: "base",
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
  injectNodeGradients(input.container);
  annotateRenderedElements(input.container, input.diagram);
  annotateFlowchartConnectors(input.container, input.diagram);
  annotateConnectorLabels(input.container);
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
  setRequirementRelationshipContext(input.container, input.focusGroup);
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

function readMermaidDiagramConfig(diagram: ResolvedDiagram): Record<string, unknown> {
  if (diagram.type === "requirementDiagram") {
    return { fontSize: 14 };
  }
  if (diagram.type !== "sankey") {
    return {};
  }

  return {
    sankey: {
      height: 860,
      useMaxWidth: false,
      width: 1560
    }
  };
}

async function loadMermaid(): Promise<MermaidModule> {
  mermaidModulePromise ??= loadMermaidWithZenUml();

  return mermaidModulePromise;
}

async function loadMermaidWithZenUml(): Promise<MermaidModule> {
  const [mermaid, zenuml] = await Promise.all([import("mermaid"), import("@mermaid-js/mermaid-zenuml")]);
  await mermaid.default.registerExternalDiagrams([zenuml.default]);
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
