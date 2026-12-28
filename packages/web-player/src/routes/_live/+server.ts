import { building, dev } from "$app/environment";
import type { RequestHandler } from "./$types";

import { createLiveChangeStream } from "$lib/server/live-changes";
import { readLiveVersion } from "$lib/server/live-collection";
import { getSourceTarget } from "$lib/source-target";

const shutdown = new AbortController();

// The production server waits for open connections before it exits; Vite's dev server does not.
/* c8 ignore next 4 -- covered by the live reload smoke test, which runs the built server */
if (!dev && !building) {
  process.once("SIGINT", () => shutdown.abort());
  process.once("SIGTERM", () => shutdown.abort());
}

/** Tells an open page when the tours on disk change. Static builds have no server and leave this out. */
export const GET: RequestHandler = () =>
  new Response(createLiveChangeStream(() => readLiveVersion(getSourceTarget()), shutdown.signal), {
    headers: { "cache-control": "no-cache", "content-type": "text/event-stream" }
  });
