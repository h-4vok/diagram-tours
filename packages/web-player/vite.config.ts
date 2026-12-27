import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  // A static build must also work from file://, where the browser refuses to load font files: inline them.
  build: process.env.DIAGRAM_TOUR_STATIC_OUT ? { assetsInlineLimit: 200_000 } : {},
  plugins: [sveltekit()],
  optimizeDeps: {
    exclude: ["svelte-sonner"]
  },
  ssr: {
    noExternal: ["svelte-sonner"]
  }
});
