import { resolve } from "node:path";

import { createTourDiagnostics } from "./diagnostics.js";
import { createDiagramModel, resolveLoadedTour } from "./diagram-model.js";
import { parseTourDocument, toDiagramTour } from "./authored-tour-draft.js";
import { readDiagramSource } from "./markdown-blocks.js";
import type { DiagramModel, LoadedAuthoredTour, StepValueNode } from "./parser-contracts.js";
import { validateResolvedTourDraft } from "./resolved-draft-diagnostics.js";
import {
  createTourContext,
  createTourValidationError,
  normalizePath,
  readNodeLocation,
  readTextFile,
  runWithContext,
  createSourceLineCounter,
  type TourContext
} from "./tour-context.js";

type LoadedDiagram = {
  model: DiagramModel;
  ownedDiagramSourceId: string;
  source: string;
};

export async function loadResolvedTour(tourPath: string) {
  const absoluteTourPath = resolve(tourPath);
  const context = createTourContext(absoluteTourPath);

  return runWithContext(context, async () => {
    return (await loadAuthoredTourDocument({
      absoluteTourPath,
      context
    })).tour;
  });
}

export async function loadAuthoredTourDocument(input: {
  absoluteTourPath: string;
  context: TourContext;
}): Promise<LoadedAuthoredTour> {
  const rawTourDocument = await readRawTourDocument(input);
  const loadedDiagram = await loadAuthoredDiagramSource(input, rawTourDocument);
  const validationDiagnostics = validateResolvedTourDraft({
    context: input.context,
    diagramModel: loadedDiagram.model,
    draft: rawTourDocument.draft,
    source: rawTourDocument.source
  });

  if (validationDiagnostics.length > 0) {
    throw createTourValidationError(input.context, validationDiagnostics);
  }

  return {
    ownedDiagramSourceId: loadedDiagram.ownedDiagramSourceId,
    tour: resolveLoadedTour({
      context: input.context,
      diagramPath: rawTourDocument.draft.diagram,
      diagramSource: loadedDiagram.source,
      rawTour: toDiagramTour(rawTourDocument.draft)
    })
  };
}

async function readRawTourDocument(input: {
  absoluteTourPath: string;
  context: TourContext;
}): Promise<{
  draft: ReturnType<typeof parseTourDocument>;
  source: string;
}> {
  const tourSource = await readTextFile(input.absoluteTourPath);

  return {
    draft: parseTourDocument({
      source: tourSource,
      context: input.context
    }),
    source: tourSource
  };
}

async function loadAuthoredDiagramSource(
  input: { absoluteTourPath: string; context: TourContext },
  rawTourDocument: {
    draft: ReturnType<typeof parseTourDocument>;
    source: string;
  }
): Promise<LoadedDiagram> {
  return readDiagramSourceWithLocation({
    absoluteTourPath: input.absoluteTourPath,
    context: input.context,
    diagramNode: rawTourDocument.draft.diagramNode,
    diagramPath: rawTourDocument.draft.diagram,
    source: rawTourDocument.source
  });
}

async function readDiagramSourceWithLocation(input: {
  absoluteTourPath: string;
  context: TourContext;
  diagramNode: StepValueNode;
  diagramPath: string;
  source: string;
}): Promise<LoadedDiagram> {
  try {
    const diagram = await readDiagramSource({
      absoluteTourPath: input.absoluteTourPath,
      context: input.context,
      diagramPath: input.diagramPath
    });

    return { ...diagram, model: createDiagramModel(diagram.source, input.context) };
  } catch (error) {
    const diagnostics = createTourDiagnostics(readDiagramError(error, input.diagramPath)).map((diagnostic) => ({
      ...diagnostic,
      location:
        diagnostic.location ??
        readNodeLocation(input.diagramNode, createSourceLineCounter(input.source))
    }));

    throw createTourValidationError(input.context, diagnostics);
  }
}

// File system errors carry a code and an absolute path that means nothing to an author.
function readDiagramError(error: unknown, diagramPath: string): unknown {
  return error instanceof Error && "code" in error
    ? new Error(`Cannot open ${normalizePath(diagramPath)}. The path is relative to this tour file.`)
    : error;
}
