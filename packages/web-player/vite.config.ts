import { fileURLToPath } from "node:url";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig, type UserConfig } from "vite";

const STATIC_ZENUML = fileURLToPath(new URL("./src/lib/mermaid/zenuml-static.ts", import.meta.url));

/*
 * A static build must also work from file://, where the browser refuses to load font files: inline them.
 * The constant lets the bundler drop what only a server can offer, such as live reload.
 */
const STATIC_CONFIG: UserConfig = {
  build: { assetsInlineLimit: 200_000 },
  define: { "import.meta.env.PUBLIC_DIAGRAM_TOUR_STATIC": JSON.stringify("true") },
  resolve: { alias: [{ find: /^@mermaid-js\/mermaid-zenuml$/u, replacement: STATIC_ZENUML }] }
};

export default defineConfig({
  ...(process.env.DIAGRAM_TOUR_STATIC_OUT ? STATIC_CONFIG : {}),
  plugins: [sveltekit()],
  optimizeDeps: {
    exclude: ["svelte-sonner"]
  },
  ssr: {
    noExternal: ["svelte-sonner"]
  }
});
