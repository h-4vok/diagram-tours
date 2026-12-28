import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { startLiveReload } from "../src/lib/live-reload";

const sources: FakeSource[] = [];

class FakeSource {
  close = vi.fn();
  onmessage: (event: { data: string }) => void = () => undefined;
  constructor(readonly url: string) {
    sources.push(this);
  }
}

describe("live reload", () => {
  beforeEach(() => {
    sources.length = 0;
    vi.stubGlobal("EventSource", FakeSource);
  });

  afterEach(() => setHidden(false));

  it("refreshes only when the server has another version than the page", () => {
    const refresh = vi.fn(async () => undefined);
    const stop = startLiveReload({ readVersion: () => "one", refresh, url: "/_live" });
    const [source] = sources as [FakeSource];

    source.onmessage({ data: "one" });
    expect(refresh).not.toHaveBeenCalled();
    source.onmessage({ data: "two" });
    expect(refresh).toHaveBeenCalledOnce();
    stop();
    expect(source.close).toHaveBeenCalled();
  });

  it("holds no connection while the tab is hidden", () => {
    const stop = startLiveReload({ readVersion: () => "one", refresh: vi.fn(), url: "/_live" });

    setHidden(true);
    expect(sources[0]?.close).toHaveBeenCalled();
    expect(sources).toHaveLength(1);
    setHidden(false);
    expect(sources).toHaveLength(2);
    setHidden(true);
    stop();
    setHidden(false);
    expect(sources).toHaveLength(2);
  });
});

function setHidden(hidden: boolean): void {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  document.dispatchEvent(new Event("visibilitychange"));
}
