import type { ExternalDiagramDefinition } from "mermaid";
import scriptUrl from "@mermaid-js/mermaid-zenuml/dist/mermaid-zenuml.min.js?url";

/*
 * Static builds use this module in place of @mermaid-js/mermaid-zenuml (see vite.config.ts). ZenUML and its cloud
 * icons weigh as much as the rest of the player, so they stay in a file of their own. A classic script tag loads
 * it because browsers refuse module imports from file://.
 */
const GLOBAL_NAME = "mermaid-zenuml";
/* The bundler writes the URL relative to the player's own file, but a static build inlines the player in the root page. */
const SCRIPT_PATH = `./_app/immutable/assets/${scriptUrl.split("/").at(-1)}`;

const plugin: ExternalDiagramDefinition = {
  detector: (source) => /^\s*zenuml/u.test(source),
  id: "zenuml",
  loader: async () => {
    await loadScript();

    return await (globalThis as unknown as Record<typeof GLOBAL_NAME, ExternalDiagramDefinition>)[GLOBAL_NAME].loader();
  }
};

export default plugin;

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");

    script.src = SCRIPT_PATH;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load ${SCRIPT_PATH}.`));
    document.head.append(script);
  });
}
