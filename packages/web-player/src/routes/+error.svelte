<svelte:options runes={false} />

<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import type { ResolvedDiagramTourCollection } from "@diagram-tour/core";

  export let data: {
    collection: ResolvedDiagramTourCollection;
  };

  const fallbackTour = data.collection.entries[0];
  const resolvedStatus = page.status;
  const resolvedMessage = page.error?.message ?? "Unknown tour.";
</script>

<svelte:head>
  <title>{resolvedStatus} | Diagram Tour</title>
</svelte:head>

<section class="message-page">
  <p class="message-page__code">{resolvedStatus}</p>
  <h1>Tour not found</h1>
  <p class="message-page__detail">{resolvedMessage}</p>
  <a class="button" href={resolve(`/${fallbackTour.slug}`)}>Back to Tours</a>
</section>
