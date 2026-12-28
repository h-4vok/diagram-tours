<svelte:options runes={false} />

<script lang="ts">
  import { readSpotlightLabel, type FocusSpotlight } from "$lib/focus-spotlight";

  export let onMove: (offset: -1 | 1) => void;
  export let spotlight: FocusSpotlight;
</script>

<div class="focus-stepper" data-testid="focus-stepper" role="group" aria-label="Focused elements in this step">
  <button
    type="button"
    class="focus-stepper__button"
    data-testid="focus-stepper-previous"
    aria-label="Previous focused element"
    on:click={() => onMove(-1)}
  >
    <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M10.500 3l-5 5 5 5"></path></svg>
  </button>
  <p class="focus-stepper__status" data-testid="focus-stepper-status" aria-live="polite">
    <strong class="focus-stepper__label">{readSpotlightLabel(spotlight)}</strong>
    <span class="focus-stepper__count">{spotlight.index + 1} of {spotlight.items.length}</span>
  </p>
  <button
    type="button"
    class="focus-stepper__button"
    data-testid="focus-stepper-next"
    aria-label="Next focused element"
    on:click={() => onMove(1)}
  >
    <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.500 3l5 5-5 5"></path></svg>
  </button>
</div>
