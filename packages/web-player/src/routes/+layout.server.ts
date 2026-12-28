import { readFile } from "node:fs/promises";
import type { LayoutServerLoad } from "./$types";

import type { ResolvedDiagramTourCollection } from "@diagram-tour/core";
import { loadLiveCollection, readLiveVersion } from "$lib/server/live-collection";
import { getSourceTarget, getSourceTargetInfo } from "$lib/source-target";

interface StaticTourPayload {
  version: 1;
  collection: ResolvedDiagramTourCollection;
}

export const load: LayoutServerLoad = async () => {
  return {
    ...(process.env.DIAGRAM_TOUR_STATIC_OUT ? { collection: await readStaticCollection() } : await readLiveSources()),
    sourceTarget: getSourceTargetInfo()
  };
};

async function readLiveSources(): Promise<{ collection: ResolvedDiagramTourCollection; sourceVersion: string }> {
  // The version comes first: a save during the load then looks like a change, not like something already shown.
  // Without a readable target, the last good tours stay and the next version refreshes them.
  const sourceVersion = await readLiveVersion(getSourceTarget()).catch(() => "");

  return { collection: await loadLiveCollection(getSourceTarget()), sourceVersion };
}

async function readStaticCollection(): Promise<ResolvedDiagramTourCollection> {
  /* c8 ignore next -- static generation always provides an explicit payload path */
  const payloadPath = process.env.DIAGRAM_TOUR_STATIC_DATA ?? "static/tours-data.json";
  const payload = JSON.parse(await readFile(payloadPath, "utf8")) as StaticTourPayload;
  return payload.collection;
}
