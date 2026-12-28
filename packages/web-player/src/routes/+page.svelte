<svelte:options runes={false} />

<script lang="ts">
  import { decodeHashPath } from "$lib/static-hash";
  import TourPlayer from "$lib/tour-player.svelte";
  import { onMount } from "svelte";
  import PageMetadata from "$lib/page-metadata.svelte";
  import { summarizeCollection, summarizeTour } from "@diagram-tour/core";
  import type { ResolvedDiagramTour, ResolvedDiagramTourCollection } from "@diagram-tour/core";

  export let data: {
    collection: ResolvedDiagramTourCollection;
    initialStepIndex: number;
    selectedSlug: string;
    tour: ResolvedDiagramTour | null;
  };

  let selectedSlug = data.selectedSlug;
  let initialStepIndex = data.initialStepIndex;
  let selectedEntry: ResolvedDiagramTourCollection["entries"][number] | null = null;
  let selectedTour: ResolvedDiagramTour | null = data.tour;

  $: selectedEntry = data.collection.entries.find((entry) => entry.slug === selectedSlug) ?? null;
  $: selectedTour = selectedEntry === null ? data.tour : selectedEntry.tour;

  onMount(() => {
    openFirstStaticTour();
    syncStaticHash();
    window.addEventListener("hashchange", syncStaticHash);

    return () => window.removeEventListener("hashchange", syncStaticHash);
  });

  // Like the server redirect from "/": without it the first step would look like a change of tour.
  function openFirstStaticTour(): void {
    if (isStaticRuntime() && isTourMissingFromHash()) {
      window.location.replace(`#/${data.selectedSlug}`);
    }
  }

  function isTourMissingFromHash(): boolean {
    return window.location.hash.length <= 1 && data.selectedSlug.length > 0;
  }

  function syncStaticHash(): void {
    if (!isStaticRuntime()) {
      return;
    }

    const hashState = readHashState(window.location.hash.slice(1));
    selectedSlug = hashState.slug;
    initialStepIndex = hashState.stepIndex;
  }

  function readHashState(hash: string): { slug: string; stepIndex: number } {
    const [rawPath = "", rawQuery = ""] = hash.split("?", 2);
    const hashSlug = decodeHashPath(rawPath).replace(/^\/+/, "");
    const slug = readHashSlug(hashSlug);

    return { slug, stepIndex: readStepIndex(rawQuery, slug) };
  }

  function readHashSlug(hashSlug: string): string {
    return hashSlug.length === 0 ? data.selectedSlug : hashSlug;
  }

  function readStepIndex(query: string, slug: string): number {
    const entry = data.collection.entries.find((item) => item.slug === slug);
    const rawStep = Number(new URLSearchParams(query).get("step"));
    const lastIndex = (entry === undefined ? 1 : entry.tour.steps.length) - 1;

    if (!Number.isInteger(rawStep)) {
      return 0;
    }

    return Math.max(0, Math.min(rawStep - 1, lastIndex));
  }

  function isStaticRuntime(): boolean {
    return import.meta.env.PUBLIC_DIAGRAM_TOUR_STATIC === "true" ||
      "__DIAGRAM_TOUR_DATA__" in window;
  }
</script>

<PageMetadata summary={selectedTour ? summarizeTour(selectedTour) : summarizeCollection(data.collection.entries)} />

{#if selectedTour}
  {#key selectedTour}
    <TourPlayer
      initialStepIndex={initialStepIndex}
      selectedSlug={selectedSlug}
      tour={selectedTour}
    />
  {/key}
{:else}
  <section class="message-page">
    <h1>No tours found</h1>
    <p class="message-page__detail">
      Add a Mermaid file, a Markdown file with a Mermaid block, or a *.tour.yaml file, then build again.
    </p>
  </section>
{/if}
