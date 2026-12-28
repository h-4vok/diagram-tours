export interface LiveReloadOptions {
  /** The version of the sources that the page shows now. */
  readVersion: () => string | undefined;
  refresh: () => Promise<void>;
  url: string;
}

/**
 * Refreshes the page when its sources change on disk. A hidden tab closes its connection, because browsers allow
 * only six per server; on return, the version that the server sends tells whether the tab missed a change.
 */
export function startLiveReload(options: LiveReloadOptions): () => void {
  let source: EventSource | null = null;

  function sync(): void {
    source?.close();
    source = document.hidden ? null : openSource(options);
  }

  sync();
  document.addEventListener("visibilitychange", sync);

  return () => {
    document.removeEventListener("visibilitychange", sync);
    source?.close();
  };
}

function openSource({ readVersion, refresh, url }: LiveReloadOptions): EventSource {
  const source = new EventSource(url);

  source.onmessage = (event: MessageEvent<string>) => {
    if (event.data !== readVersion()) {
      void refresh();
    }
  };

  return source;
}
