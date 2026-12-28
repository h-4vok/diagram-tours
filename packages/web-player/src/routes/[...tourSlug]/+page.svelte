<svelte:options runes={false} />

<script lang="ts">
  import TourPlayer from "$lib/tour-player.svelte";
  import PageMetadata from "$lib/page-metadata.svelte";
  import { summarizeTour, type ResolvedDiagramTour } from "@diagram-tour/core";

  export let data: {
    initialStepIndex: number;
    selectedSlug: string;
    tour: ResolvedDiagramTour;
  };
</script>

<PageMetadata summary={summarizeTour(data.tour)} />

{#key data.selectedSlug}
  <TourPlayer
    initialStepIndex={data.initialStepIndex}
    selectedSlug={data.selectedSlug}
    tour={data.tour}
  />
{/key}
