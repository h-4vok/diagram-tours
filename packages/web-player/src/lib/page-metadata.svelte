<svelte:options runes={false} />

<script lang="ts">
  import type { PageSummary } from "@diagram-tour/core";

  /* `diagram-tours build` fills in these tags for the root page: keep them in step with build-metadata.ts in the CLI. */
  export let summary: PageSummary;
</script>

<svelte:head>
  <title>{summary.title === "Diagram Tours" ? summary.title : `${summary.title} | Diagram Tour`}</title>
  <meta name="description" content={summary.description} />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Diagram Tours" />
  <meta property="og:title" content={summary.title} />
  <meta property="og:description" content={summary.description} />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content={summary.title} />
  <meta name="twitter:description" content={summary.description} />
</svelte:head>
