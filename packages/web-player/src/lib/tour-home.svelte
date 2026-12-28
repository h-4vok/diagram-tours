<svelte:options runes={false} />

<script lang="ts">
  import type { ResolvedDiagramTourCollectionEntry } from "@diagram-tour/core";
  import { onMount } from "svelte";

  import { readStoredVisits, type TourVisit } from "$lib/browse-recents";
  import { safeStorage } from "$lib/safe-storage";
  import { createHomeGroups, findTourToResume, formatStepCount } from "$lib/tour-home";
  import { createTourHref } from "$lib/tour-href";

  export let entries: ResolvedDiagramTourCollectionEntry[];
  /** Slug of a link that matches no tour, or empty. */
  export let missingSlug = "";

  let visits: TourVisit[] = [];

  $: groups = createHomeGroups(entries, visits);
  $: tourToResume = findTourToResume(groups, visits);

  onMount(() => {
    visits = readStoredVisits(safeStorage);
  });
</script>

<div class="home" data-testid="tour-home">
  <header class="home__header">
    <div class="home__bar">
      <div>
        <h1 class="home__title">Choose a tour</h1>
        <p class="home__intro">
          {entries.length} guided tours. Each one walks you through a diagram, one step at a time.
        </p>
      </div>
      {#if tourToResume !== null}
        <!-- eslint-disable svelte/no-navigation-without-resolve -- createTourHref resolves -->
        <a
          class="home__resume"
          data-testid="home-resume"
          href={createTourHref(tourToResume.slug, tourToResume.resumeStep)}
        >
          <span class="home__resumetitle">{tourToResume.title}</span>
          <span>Continue at step {tourToResume.resumeStep} of {tourToResume.stepCount}</span>
          <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11.500M8.500 3l5 5-5 5"></path></svg>
        </a>
      {/if}
    </div>
  </header>

  <div class="home__groups">
    {#if missingSlug.length > 0}
      <p class="home__notice" role="status" data-testid="home-missing-tour">
        There is no tour at "{missingSlug}". It may have been moved or renamed.
      </p>
    {/if}

    {#each groups as group (group.title)}
      <section class="home-group" data-testid="home-group" aria-label={group.title ?? "All tours"}>
        {#if group.title !== null}
          <h2 class="home-group__title">{group.title}</h2>
        {/if}
        <ul class="home-group__tours">
          {#each group.tours as tour (tour.slug)}
            <li>
              <a
                class="home-tour"
                class:home-tour--started={tour.resumeStep !== null}
                data-testid="home-tour"
                href={createTourHref(tour.slug, tour.resumeStep)}
              >
                <span class="home-tour__sign">
                  <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d={tour.kind.icon}></path></svg>
                </span>
                <span class="home-tour__text">
                  <span class="home-tour__title">{tour.title}</span>
                  <span class="home-tour__meta">{tour.kind.label}, {formatStepCount(tour.stepCount)}</span>
                  {#if tour.resumeStep !== null}
                    <span class="home-tour__progress">
                      Continue at step {tour.resumeStep} of {tour.stepCount}
                    </span>
                  {/if}
                </span>
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
</div>
