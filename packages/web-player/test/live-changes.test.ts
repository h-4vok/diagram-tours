import { describe, expect, it, vi } from "vitest";

import { GET } from "../src/routes/_live/+server";
import { createLiveChangeStream } from "../src/lib/server/live-changes";

describe("live change stream", () => {
  it("announces each settled version once and survives a failed read", async () => {
    const versions = ["a", "a", "a", "half", new Error("folder is gone"), "b", "b"];
    const read = vi.fn(async () => {
      const next = versions.length > 1 ? versions.shift() : versions[0];

      if (next instanceof Error) {
        throw next;
      }

      return next as string;
    });
    const shutdown = new AbortController();
    const reader = createLiveChangeStream(read, shutdown.signal).getReader();

    expect(await readText(reader)).toBe("data: a\n\n");
    expect(await readText(reader)).toBe("data: b\n\n");
    const last = reader.read();
    shutdown.abort();
    expect((await last).done).toBe(true);
  }, 10_000);

  it("stops reading when the page disconnects", async () => {
    const read = vi.fn(async () => "a");
    const reader = createLiveChangeStream(read, new AbortController().signal).getReader();

    await reader.read();
    // Let the stream wait for its next version, as it does nearly all the time a page is open.
    await new Promise((resolve) => setTimeout(resolve, 50));
    await reader.cancel();
    const readCount = read.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 700));

    expect(read.mock.calls.length - readCount).toBeLessThanOrEqual(1);
  });

  it("is served as an event stream for the current source target", async () => {
    const response = await GET({} as never);
    const reader = response.body!.getReader();

    expect(response.headers.get("content-type")).toBe("text/event-stream");
    expect(await readText(reader)).toMatch(/^data: [0-9a-f]{64}\n\n$/u);
    await reader.cancel();
  });
});

async function readText(reader: ReadableStreamDefaultReader<Uint8Array>): Promise<string> {
  return new TextDecoder().decode((await reader.read()).value);
}
