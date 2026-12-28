<svelte:options runes={false} />

<script lang="ts">
  import { building } from "$app/environment";
  import { decodeHashPath } from "$lib/static-hash";
  import TourHome from "$lib/tour-home.svelte";
  import { createTourHref, isStaticRuntime } from "$lib/tour-href";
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

  // Before the first render, so that a link to a tour never flashes the home page.
  if (typeof window !== "undefined") {
    syncStaticHash();
  }

  onMount(() => {
    openOnlyStaticTour();
    syncStaticHash();
    window.addEventListener("hashchange", syncStaticHash);

    return () => window.removeEventListener("hashchange", syncStaticHash);
  });

  // Like the server redirect from "/": the only tour gets its own link.
  function openOnlyStaticTour(): void {
    if (isStaticRuntime() && isTourMissingFromHash()) {
      window.location.replace(createTourHref(data.selectedSlug));
    }
  }

  function isTourMissingFromHash(): boolean {
    return /^#?\/?$/.test(window.location.hash) && data.selectedSlug.length > 0;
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
</script>

<PageMetadata summary={selectedTour ? summarizeTour(selectedTour) : summarizeCollection(data.collection.entries)} />

<!-- A static page is built before anyone knows which tour its link asks for, so it starts empty. -->
{#if building}
  <div aria-busy="true"></div>
{:else if selectedTour}
  {#key selectedTour}
    <TourPlayer
      initialStepIndex={initialStepIndex}
      selectedSlug={selectedSlug}
      tour={selectedTour}
    />
  {/key}
{:else if data.collection.entries.length > 0}
  <TourHome entries={data.collection.entries} missingSlug={selectedSlug} />
{:else}
  <section class="message-page">
    <h1>No tours found</h1>
    <p class="message-page__detail">
      Add a Mermaid file, a Markdown file with a Mermaid block, or a *.tour.yaml file, then build again.
    </p>
  </section>
{/if}
