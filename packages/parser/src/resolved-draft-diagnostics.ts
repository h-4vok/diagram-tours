import type { DiagramElement, TourDiagnostic } from "@diagram-tour/core";

import { createElementIndex, readTextReferenceIds } from "./diagram-model.js";
import type { AuthoredTourDraft, DiagramModel, StepDraft, StepValueNode } from "./parser-contracts.js";
import {
  appendDiagnostic,
  createSourceLineCounter,
  createTourValidationCollector,
  readNodeLocation,
  type TourContext
} from "./tour-context.js";
import { ARCHITECTURE_CONNECTION_IDENTITY_MESSAGE, hasArchitectureConnectionIdentityCollision } from "./architecture-diagram-model.js";
import { createUnknownElementMessage } from "./unknown-element-message.js";

export function validateResolvedTourDraft(input: {
  context: TourContext;
  diagramModel: DiagramModel;
  draft: AuthoredTourDraft;
  source: string;
}): TourDiagnostic[] {
  const collector = createTourValidationCollector();
  const elementIndex = createElementIndex(input.diagramModel.elements, input.diagramModel.type);
  const lineCounter = createSourceLineCounter(input.source);

  validateArchitectureConnectionIdentity({ collector, context: input.context, diagramModel: input.diagramModel, diagramNode: input.draft.diagramNode, lineCounter });

  input.draft.steps.forEach((step, index) =>
    validateResolvedDraftStep({
      collector,
      context: input.context,
      diagramPath: input.draft.diagram,
      elementIndex,
      lineCounter,
      step,
      stepIndex: index + 1
    })
  );

  return collector.diagnostics;
}

function validateArchitectureConnectionIdentity(input: {
  collector: ReturnType<typeof createTourValidationCollector>;
  context: TourContext;
  diagramModel: DiagramModel;
  diagramNode: StepValueNode;
  lineCounter: ReturnType<typeof createSourceLineCounter>;
}): void {
  if (input.diagramModel.type !== "architecture") { return; }
  if (hasArchitectureConnectionIdentityCollision(input.diagramModel.elements)) {
    appendDiagnostic(input.collector, {
      location: readNodeLocation(input.diagramNode, input.lineCounter),
      message: ARCHITECTURE_CONNECTION_IDENTITY_MESSAGE
    });
  }
}

function validateResolvedDraftStep(input: {
  collector: ReturnType<typeof createTourValidationCollector>;
  context: TourContext;
  diagramPath: string;
  elementIndex: Map<string, DiagramElement>;
  lineCounter: ReturnType<typeof createSourceLineCounter>;
  step: StepDraft;
  stepIndex: number;
}): void {
  validateFocusReferences({
    collector: input.collector,
    context: input.context,
    diagramPath: input.diagramPath,
    elementIndex: input.elementIndex,
    focus: input.step.focus,
    focusNodes: input.step.focusNodes,
    lineCounter: input.lineCounter,
    stepIndex: input.stepIndex
  });
  validateTextReferences({
    collector: input.collector,
    context: input.context,
    diagramPath: input.diagramPath,
    elementIndex: input.elementIndex,
    lineCounter: input.lineCounter,
    stepIndex: input.stepIndex,
    text: input.step.text,
    textNode: input.step.textNode
  });
}

function validateFocusReferences(input: {
  collector: ReturnType<typeof createTourValidationCollector>;
  context: TourContext;
  diagramPath: string;
  elementIndex: Map<string, DiagramElement>;
  focus: string[];
  focusNodes: StepValueNode[];
  lineCounter: ReturnType<typeof createSourceLineCounter>;
  stepIndex: number;
}): void {
  input.focus.forEach((elementId, index) => {
    if (input.elementIndex.has(elementId)) {
      return;
    }

    appendDiagnostic(input.collector, {
      location: readNodeLocation(input.focusNodes[index]!, input.lineCounter),
      message: createUnknownElementMessage({
        context: input.context,
        diagramPath: input.diagramPath,
        elementId,
        elementIndex: input.elementIndex,
        kind: "focus",
        stepIndex: input.stepIndex
      })
    });
  });
}

function validateTextReferences(input: {
  collector: ReturnType<typeof createTourValidationCollector>;
  context: TourContext;
  diagramPath: string;
  elementIndex: Map<string, DiagramElement>;
  lineCounter: ReturnType<typeof createSourceLineCounter>;
  stepIndex: number;
  text: string;
  textNode: StepValueNode;
}): void {
  for (const elementId of readTextReferenceIds(input.text)) {
    if (input.elementIndex.has(elementId)) {
      continue;
    }

    appendDiagnostic(input.collector, {
      location: readNodeLocation(input.textNode, input.lineCounter),
      message: createUnknownElementMessage({
        context: input.context,
        diagramPath: input.diagramPath,
        elementId,
        elementIndex: input.elementIndex,
        kind: "text",
        stepIndex: input.stepIndex
      })
    });
  }
}
