<svelte:options runes={false} />

<script lang="ts">
  import { afterUpdate, tick } from "svelte";

  import type { TourPlayerState } from "$lib/player-state";
  import { createStepLabel, createStepTextSegments } from "$lib/tour-step-links";
  import type { ResolvedDiagramTour } from "@diagram-tour/core";

  export let isCollapsed: boolean;
  export let onStep: (stepIndex: number) => void;
  export let onToggle: () => void;
  export let state: TourPlayerState;
  export let tour: ResolvedDiagramTour;

  let route: HTMLOListElement | undefined;
  let revealedStep: HTMLElement | null = null;
  $: textSegments = createStepTextSegments(state.step);
  $: toggleLabel = isCollapsed ? "Show tour steps" : "Hide tour steps";

  // The current stop scrolls into view when it changes, not on every update, so the user can still browse the route.
  afterUpdate(() => {
    const currentStep = readCurrentStop();

    if (currentStep !== revealedStep) {
      revealedStep = currentStep;
      revealStep(currentStep);
    }
  });

  function readCurrentStop(): HTMLElement | null {
    return route?.querySelector<HTMLElement>('[aria-current="step"]') ?? null;
  }

  function revealStep(step: HTMLElement | null): void {
    if (step === null || route === undefined) {
      return;
    }

    const spaceAround = Math.max(0, route.clientHeight - step.offsetHeight);

    route.scrollTop = step.offsetTop - spaceAround / 2;
  }

  // The clicked stop turns into the sign, so keyboard focus has to follow it.
  async function goToStop(stepIndex: number): Promise<void> {
    onStep(stepIndex);
    await tick();
    route?.querySelector<HTMLElement>('[data-testid="step-text-container"]')?.focus({ preventScroll: true });
  }

  function readStopState(stepIndex: number, currentStepIndex: number): string {
    if (stepIndex === currentStepIndex) {
      return "current";
    }

    return stepIndex < currentStepIndex ? "past" : "next";
  }
</script>

<aside
  class="tour-column"
  class:tour-column--collapsed={isCollapsed}
  data-testid="tour-column"
  aria-label="Tour steps"
>
  <header class="tour-column__header">
    {#if !isCollapsed}
      <h1 class="tour-column__title" title={tour.title}>{tour.title}</h1>
    {/if}
    <button
      type="button"
      class="tour-column__toggle"
      data-testid="tour-column-toggle"
      aria-expanded={!isCollapsed}
      aria-label={toggleLabel}
      title={toggleLabel}
      on:click={onToggle}
    >
      <svg class="icon" viewBox="0 0 16 16" aria-hidden="true">
        {#if isCollapsed}
          <path class="tour-column__icon--side" d="M2.500 2v12M6 8h8M10.500 4.500 14 8l-3.500 3.500"></path>
          <path class="tour-column__icon--sheet" d="M3 10.500l5-5 5 5"></path>
        {:else}
          <path class="tour-column__icon--side" d="M2.500 2v12M14 8H6M9.500 4.500 6 8l3.500 3.500"></path>
          <path class="tour-column__icon--sheet" d="M3 5.500l5 5 5-5"></path>
        {/if}
      </svg>
    </button>
  </header>

  {#if !isCollapsed}
    <ol bind:this={route} class="route" data-testid="step-timeline">
      {#each tour.steps as step, stepIndex (step.index)}
        <li
          class={`route__stop route__stop--${readStopState(stepIndex, state.stepIndex)}`}
          data-testid="timeline-step"
          aria-current={stepIndex === state.stepIndex ? "step" : undefined}
        >
          {#if stepIndex === state.stepIndex}
            <div class="route__sign" data-testid="step-text-container" tabindex="-1">
              <p data-testid="step-text" class="route__text">
                {#each textSegments as segment, segmentIndex (segmentIndex)}
                  {#if segment.kind === "code"}<code>{segment.content}</code>{:else if segment.kind === "label"}<strong
                      >{segment.content}</strong
                    >{:else}{segment.content}{/if}
                {/each}
              </p>
            </div>
          {:else}
            <button
              type="button"
              class="route__link"
              data-testid="timeline-step-button"
              title={createStepLabel(step)}
              on:click={() => void goToStop(stepIndex)}
            >
              <span class="route__label">{createStepLabel(step)}</span>
            </button>
          {/if}
        </li>
      {/each}
    </ol>
  {/if}

  <slot />

  <div class="step-nav" data-testid="step-nav">
    <button
      type="button"
      class="step-nav__button"
      data-testid="previous-button"
      aria-label="Previous step"
      disabled={!state.canGoPrevious}
      on:click={() => onStep(state.stepIndex - 1)}
    >
      <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M14 8H2.500M7.500 3l-5 5 5 5"></path></svg>
    </button>
    <p class="step-nav__count" data-testid="step-count" aria-live="polite">
      Step {state.stepIndex + 1} of {tour.steps.length}
    </p>
    <button
      type="button"
      class="step-nav__button step-nav__button--next"
      data-testid="next-button"
      aria-label="Next step"
      disabled={!state.canGoNext}
      on:click={() => onStep(state.stepIndex + 1)}
    >
      <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11.500M8.500 3l5 5-5 5"></path></svg>
    </button>
  </div>
</aside>
