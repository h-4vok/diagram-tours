import { setTimeout as delay } from "node:timers/promises";

const MIN_PAUSE_MS = 300;
/* Reading a very large tree must not keep the machine busy, so the pause grows with the time a read takes. */
const PAUSE_PER_READ_MS = 9;

/**
 * Streams the version of the sources as server-sent events. It compares file times instead of using fs.watch, which
 * misses network drives and containers, watches node_modules on Linux, and holds folders open on Windows. The loop
 * lives as long as its connection.
 */
export function createLiveChangeStream(
  readVersion: () => Promise<string>,
  shutdown: AbortSignal
): ReadableStream<Uint8Array> {
  const connection = new AbortController();
  const versions = watchVersions(readVersion, AbortSignal.any([connection.signal, shutdown]));
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    cancel: () => connection.abort(),
    pull: async (controller) => {
      const next = await versions.next();

      if (connection.signal.aborted) {
        return;
      }

      if (next.done === true) {
        controller.close();
        return;
      }

      controller.enqueue(encoder.encode(`data: ${next.value}\n\n`));
    }
  });
}

/** A version counts once two reads agree on it, so a save that is still being written is not announced. */
async function* watchVersions(
  readVersion: () => Promise<string>,
  signal: AbortSignal
): AsyncGenerator<string, void> {
  let announced = "";
  let previous: string | null = null;

  while (!signal.aborted) {
    const startedAt = performance.now();
    // A folder can disappear in the middle of a read; the next one tells what is left.
    const current = await readVersion().catch(() => null);

    if (isNews({ announced, current, previous })) {
      announced = current as string;
      yield announced;
    }

    previous = current;
    await pause(performance.now() - startedAt, signal);
  }
}

function isNews(versions: { announced: string; current: string | null; previous: string | null }): boolean {
  return ![versions.announced, null].includes(versions.current) && versions.current === versions.previous;
}

async function pause(readDuration: number, signal: AbortSignal): Promise<void> {
  await delay(Math.max(MIN_PAUSE_MS, readDuration * PAUSE_PER_READ_MS), undefined, { signal }).catch(() => undefined);
}
