<script lang="ts">
  import { afterNavigate, goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import {
    buildBrowsePaletteSections,
    flattenBrowsePaletteSections,
    moveBrowsePaletteSlug,
    readInitialBrowsePaletteSlug,
    type BrowsePaletteItem,
    type BrowsePaletteSection
  } from "$lib/browse-palette";
  import {
    readStoredFavoriteSlugs,
    toggleFavoriteSlug,
    writeStoredFavoriteSlugs
  } from "$lib/browse-favorites";
  import {
    readRecentSlugs,
    readStoredVisits,
    rememberVisit,
    writeStoredVisits
  } from "$lib/browse-recents";
  import {
    countDiagnosticIssues,
    createDiagnosticDisplayGroups
  } from "$lib/diagnostics";
  import {
    readActiveInteractionContext,
    type ActiveInteractionContext,
    ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE
  } from "$lib/interaction-context";
  import IssuesPanel from "$lib/issues-panel.svelte";
  import { startLiveReload } from "$lib/live-reload";
  import { safeStorage } from "$lib/safe-storage";
  import ShortcutsDialog from "$lib/shortcuts-dialog.svelte";
  import type { SourceTargetInfo } from "$lib/source-target";
  import { decodeHashPath } from "$lib/static-hash";
  import { formatStepCount, readFolderLabel, readOnlyEntry } from "$lib/tour-home";
  import { createTourHref, isStaticRuntime } from "$lib/tour-href";
  import type { ResolvedDiagramTourCollection } from "@diagram-tour/core";
  import { onMount, tick } from "svelte";
  import { Toaster } from "svelte-sonner";
  import "../styles/index.css";

  export let data: {
    collection: ResolvedDiagramTourCollection;
    sourceTarget: SourceTargetInfo;
    sourceVersion?: string;
  };

  let isBrowseOpen = false;
  let isDiagnosticsOpen = false;
  let isShortcutsOpen = false;
  let diagnosticsTrigger: HTMLButtonElement | undefined;
  let previousPathname = "";
  let browsePanel: HTMLDivElement | undefined;
  let browseSearchInput: HTMLInputElement | undefined;
  let browseOpenedAt = 0;
  let browseOpenedForPath: string | null = null;
  let browseSearch = "";
  let favoriteSlugs: string[] = [];
  let recentSlugs: string[] = [];
  let activeEntry: ResolvedDiagramTourCollection["entries"][number] | null = null;
  let activeSlug: string | null = null;
  let browseShortcutHint = "Cmd K";
  let browseSections: BrowsePaletteSection[] = [];
  let browseItems: BrowsePaletteItem[] = [];
  let activeBrowseSlug: string | null = null;
  let diagnosticGroups = createDiagnosticDisplayGroups(data.collection.skipped);
  let diagnosticIssueCount = countDiagnosticIssues(diagnosticGroups);
  let isHydrated = false;
  let currentPathname: string = page.url.pathname;
  let activeInteractionContext: ActiveInteractionContext = "diagram";
  let homeHref = "";

  // A static build keeps the tour in the hash, so the destination pathname would be the path of the file.
  afterNavigate(() => {
    currentPathname = readCurrentPathname();
    rememberCurrentStep();
  });

  // A server redirects "/" to the only tour; a static build has nobody to do that.
  $: {
    // Links resolve differently once the page is hydrated, so this runs again then.
    void isHydrated;
    homeHref = createTourHref((readOnlyEntry(data.collection.entries) ?? { slug: "" }).slug);
  }

  $: {
    activeSlug = readActiveSlug(currentPathname);
    activeEntry = readActiveEntry(data.collection.entries, activeSlug);
    diagnosticGroups = createDiagnosticDisplayGroups(data.collection.skipped);
    diagnosticIssueCount = countDiagnosticIssues(diagnosticGroups);
    browseSections = buildBrowsePaletteSections({
      entries: data.collection.entries,
      favoriteSlugs,
      query: browseSearch,
      recentSlugs
    });
    browseItems = flattenBrowsePaletteSections(browseSections);
    activeBrowseSlug = readInitialBrowsePaletteSlug({
      activeSlug: activeBrowseSlug,
      currentSlug: browseSearch.length > 0 ? null : activeSlug,
      items: browseItems
    });
    activeInteractionContext = readActiveInteractionContext({
      isBrowseOpen,
      isDiagnosticsOpen,
      isShortcutsOpen
    });
  }

  async function openBrowsePalette(): Promise<void> {
    if (isBrowseOpen) {
      await tick();
      focusBrowseEntry();

      return;
    }

    void closeDiagnostics();
    browseOpenedAt = Date.now();
    browseOpenedForPath = currentPathname;
    isBrowseOpen = true;
    activeBrowseSlug = readInitialBrowsePaletteSlug({
      activeSlug: null,
      currentSlug: activeSlug,
      items: browseItems
    });
    await tick();
    focusBrowseEntry();
  }

  async function toggleDiagnostics(): Promise<void> {
    if (isDiagnosticsOpen) {
      await closeDiagnostics();

      return;
    }

    closeBrowse();
    isDiagnosticsOpen = true;
    await announceCanvasResize();
  }

  function closeBrowse(): void {
    isBrowseOpen = false;
    browseSearch = "";
    activeBrowseSlug = null;
    browseOpenedForPath = null;
  }

  async function closeDiagnostics(): Promise<void> {
    if (!isDiagnosticsOpen) {
      return;
    }

    isDiagnosticsOpen = false;
    await announceCanvasResize();
  }

  function closeDiagnosticsPanel(): void {
    void closeDiagnostics();
    diagnosticsTrigger?.focus();
  }

  // The panel changes the space the diagram has, and the player already recentres the step on a resize.
  async function announceCanvasResize(): Promise<void> {
    await tick();
    window.dispatchEvent(new Event("resize"));
  }

  function handleBrowseBackdropClick(): void {
    if (Date.now() - browseOpenedAt < 150) {
      return;
    }

    closeBrowse();
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (!isShortcutsOpen && !handleOpeningShortcut(event)) {
      handleOpenPanelKeydown(event);
    }
  }

  function handleOpeningShortcut(event: KeyboardEvent): boolean {
    const openPanel = readShortcutAction(event);

    if (openPanel === null) {
      return false;
    }

    event.preventDefault();
    openPanel();

    return true;
  }

  function readShortcutAction(event: KeyboardEvent): (() => void) | null {
    if (isBrowseShortcut(event)) {
      return () => void openBrowsePalette();
    }

    return isShortcutsKey(event) ? openShortcuts : null;
  }

  function openShortcuts(): void {
    isShortcutsOpen = true;
  }

  function handleOpenPanelKeydown(event: KeyboardEvent): void {
    if (!handleOverlayEscape(event.key, isBrowseOpen, isDiagnosticsOpen)) {
      handleBrowsePaletteKeydown(event);
    }
  }

  function handleExternalBrowseToggle(): void {
    void openBrowsePalette();
  }

  onMount(() => {
    favoriteSlugs = readStoredFavoriteSlugs(safeStorage);
    recentSlugs = readRecentSlugs(readStoredVisits(safeStorage));
    browseShortcutHint = isMacPlatform(window.navigator) ? "Cmd K" : "Ctrl K";
    currentPathname = readCurrentPathname();
    previousPathname = currentPathname;
    isHydrated = true;
    rememberCurrentStep();
    window.addEventListener("diagram-tour-toggle-browse", handleExternalBrowseToggle);
    window.addEventListener("hashchange", handleHashChange);

    return () => {
      window.removeEventListener("diagram-tour-toggle-browse", handleExternalBrowseToggle);
      window.removeEventListener("hashchange", handleHashChange);
    };
  });

  // The bundler drops this branch from static builds, which have no server to ask.
  if (import.meta.env.PUBLIC_DIAGRAM_TOUR_STATIC !== "true") {
    onMount(() =>
      startLiveReload({ readVersion: () => data.sourceVersion, refresh: invalidateAll, url: resolve("/_live") })
    );
  }

  $: if (currentPathname !== previousPathname) {
    previousPathname = currentPathname;
    if (browseOpenedForPath !== currentPathname) {
      closeBrowse();
    }
    void closeDiagnostics();
  }

  function handleBrowseSearchInput(event: Event): void {
    browseSearch = (event.currentTarget as HTMLInputElement).value;
    activeBrowseSlug = null;
  }

  function toggleFavorite(slug: string): void {
    favoriteSlugs = toggleFavoriteSlug(favoriteSlugs, slug);
    writeStoredFavoriteSlugs(safeStorage, favoriteSlugs);
  }

  function isFavorite(slug: string): boolean {
    return favoriteSlugs.includes(slug);
  }

  function openBrowseItem(slug: string): Promise<void> {
    const { match } = browseItems.find((item) => item.slug === slug) ?? { match: null };

    return navigateToTour(slug, match === null ? null : match.stepNumber);
  }

  // Jumping inside the open tour is one more step change, so it does not add a history entry either.
  async function navigateToTour(slug: string, stepNumber: number | null): Promise<void> {
    const href = createTourHref(slug, stepNumber);
    const isSameTour = slug === activeSlug;

    closeBrowse();

    if (isStaticRuntime()) {
      window.location[isSameTour ? "replace" : "assign"](href);
      return;
    }

    currentPathname = new URL(href, page.url).pathname;
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- createTourHref resolves
    await goto(href, { replaceState: isSameTour });
  }

  function handleHashChange(): void {
    currentPathname = readCurrentPathname();
    rememberCurrentStep();
  }

  function setActiveBrowseSlug(slug: string): void {
    activeBrowseSlug = slug;
  }

  function readActiveSlug(pathname: string): string | null {
    const slug = decodeHashPath(pathname).replace(/^\/+/, "");

    return slug.length === 0 ? null : slug;
  }

  function shouldCloseOverlayOnEscape(
    key: string,
    browseOpen: boolean,
    diagnosticsOpen: boolean
  ): boolean {
    return key === "Escape" && (browseOpen || diagnosticsOpen);
  }

  function handleOverlayEscape(
    key: string,
    browseOpen: boolean,
    diagnosticsOpen: boolean
  ): boolean {
    if (!shouldCloseOverlayOnEscape(key, browseOpen, diagnosticsOpen)) {
      return false;
    }

    closeBrowse();

    if (diagnosticsOpen) {
      closeDiagnosticsPanel();
    }

    return true;
  }

  function isBrowseShortcut(event: KeyboardEvent): boolean {
    if (isEditingField(document.activeElement)) {
      return false;
    }

    return isMetaBrowseShortcut(event) || isSlashBrowseShortcut(event);
  }

  function isShortcutsKey(event: KeyboardEvent): boolean {
    return event.key === "?" && !hasBrowseModifier(event) && !isEditingField(document.activeElement);
  }

  function isMetaBrowseShortcut(event: KeyboardEvent): boolean {
    return event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);
  }

  function isSlashBrowseShortcut(event: KeyboardEvent): boolean {
    return event.key === "/" && !hasBrowseModifier(event);
  }

  function isEditingField(element: Element | null): boolean {
    return element !== null && (isFormField(element) || isContentEditableField(element));
  }

  function readActiveEntry(
    entries: ResolvedDiagramTourCollection["entries"],
    slug: string | null
  ): ResolvedDiagramTourCollection["entries"][number] | null {
    return entries.find((entry) => entry.slug === slug) ?? null;
  }

  function readBrowseRowTestId(sectionId: BrowsePaletteSection["id"]): string {
    if (sectionId === "favorites") {
      return "browse-favorite-row";
    }

    if (sectionId === "recent") {
      return "browse-recent-row";
    }

    return "browse-tour-row";
  }

  function readMatchPlace(stepNumber: number | null): string {
    return stepNumber === null ? "In the diagram" : `Step ${stepNumber}`;
  }

  function readCurrentPathname(): string {
    return isStaticRuntime() ? readHashPath(window.location.hash) : page.url.pathname;
  }

  function readHashPath(hash: string): string {
    const path = hash.slice(1).split("?", 1)[0] ?? "";
    return path.length === 0 ? "/" : path;
  }

  function readCurrentStep(): number | null {
    const { search } = isStaticRuntime() ? new URL(window.location.hash.slice(1), "http://hash") : page.url;
    const step = Number(new URLSearchParams(search).get("step"));

    return step > 0 ? Math.floor(step) : null;
  }

  function rememberCurrentStep(): void {
    const entry = readActiveEntry(data.collection.entries, readActiveSlug(currentPathname));

    if (isHydrated && entry !== null) {
      rememberStep(entry.slug, readCurrentStep());
    }
  }

  // Other tabs write the same list, so it is read again each time.
  function rememberStep(slug: string, step: number | null): void {
    const visits = rememberVisit(readStoredVisits(safeStorage), { slug, step });

    writeStoredVisits(safeStorage, visits);
    recentSlugs = readRecentSlugs(visits);
  }

  function focusBrowseEntry(): void {
    if (browseSearchInput !== undefined) {
      browseSearchInput.focus();
      browseSearchInput.select();

      return;
    }

    browsePanel?.focus();
  }

  function isMacPlatform(navigatorValue: Navigator): boolean {
    return /mac/i.test(navigatorValue.userAgent);
  }

  function handleBrowsePaletteKeydown(event: KeyboardEvent): void {
    if (!isBrowseOpen) {
      return;
    }

    if (handleBrowseArrowKeydown(event)) {
      return;
    }

    handleBrowseEnterKeydown(event, activeBrowseSlug);
  }

  function handleBrowseArrowKeydown(event: KeyboardEvent): boolean {
    const direction = readBrowseArrowDirection(event.key);

    if (direction === null) {
      return false;
    }

    event.preventDefault();
    activeBrowseSlug = moveBrowsePaletteSlug({
      activeSlug: activeBrowseSlug,
      direction,
      items: browseItems
    });
    void revealActiveBrowseRow();

    return true;
  }

  async function revealActiveBrowseRow(): Promise<void> {
    await tick();
    document.querySelector(".browse-row--active")?.scrollIntoView({ block: "nearest" });
  }

  function handleBrowseEnterKeydown(event: KeyboardEvent, slug: string | null): void {
    if (slug === null || !isOpeningKeydown(event)) {
      return;
    }

    event.preventDefault();
    void openBrowseItem(slug);
  }

  // On a favorite button, Enter toggles the favorite.
  function isOpeningKeydown(event: KeyboardEvent): boolean {
    return event.key === "Enter" && document.activeElement?.closest(".browse-row__favorite") === null;
  }

  function hasBrowseModifier(event: KeyboardEvent): boolean {
    return event.metaKey || event.ctrlKey || event.altKey;
  }

  function readBrowseArrowDirection(key: string): -1 | 1 | null {
    if (key === "ArrowDown") {
      return 1;
    }

    if (key === "ArrowUp") {
      return -1;
    }

    return null;
  }

  function isFormField(element: Element): boolean {
    return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement;
  }

  function isContentEditableField(element: Element): boolean {
    return element.getAttribute("contenteditable") === "true";
  }
</script>

<svelte:window on:keydown={handleWindowKeydown} />

<div
  class="theme-root"
  data-hydrated={isHydrated}
  data-testid="theme-root"
  {...{ [ACTIVE_INTERACTION_CONTEXT_ATTRIBUTE]: activeInteractionContext }}
>
  <Toaster position="bottom-right" />

  <div class="app-shell">
    <header class="topbar">
      <div class="topbar__left" data-testid="topbar-left">
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- createTourHref resolves -->
        <a href={homeHref} class="topbar__brand">diagram-tours</a>
        <p class="topbar__breadcrumbs" data-testid="topbar-breadcrumbs">
          {#if activeEntry !== null}
            {#if readFolderLabel(activeEntry.sourcePath).length > 0}{readFolderLabel(activeEntry.sourcePath)} /{/if}
            <strong>{activeEntry.title}</strong>
          {/if}
        </p>
      </div>

      <div class="topbar__center" data-testid="topbar-center">
        <button
          type="button"
          class="topbar__search"
          data-testid="search-hint-trigger"
          aria-expanded={isBrowseOpen}
          aria-controls="browse-panel"
          on:click={() => void openBrowsePalette()}
        >
          <svg class="icon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5"></circle>
            <path d="M10.5 10.5 14 14"></path>
          </svg>
          <span>Search tours...</span>
          <span class="topbar__searchkey">{browseShortcutHint}</span>
        </button>
      </div>

      <div class="topbar__actions" data-testid="topbar-right">
        <button
          bind:this={diagnosticsTrigger}
          type="button"
          class="diagnostics-trigger"
          data-testid="diagnostics-trigger"
          aria-expanded={isDiagnosticsOpen}
          aria-controls="diagnostics-panel"
          on:click={() => void toggleDiagnostics()}
        >
          <span class="diagnostics-trigger__label">Issues</span>
          <span
            class="diagnostics-trigger__count"
            class:diagnostics-trigger__count--active={diagnosticIssueCount > 0}
            data-testid="diagnostics-count"
          >
            {diagnosticIssueCount}
          </span>
        </button>
        <button
          type="button"
          class="topbar__help"
          data-testid="shortcuts-trigger"
          aria-haspopup="dialog"
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts"
          on:click={openShortcuts}
        >
          ?
        </button>
        <a class="topbar__credit" href="https://github.com/h-4vok/diagram-tours" target="_blank" rel="noreferrer">
          Made with <span>Diagram Tours</span>
        </a>
      </div>
    </header>

    <div class="app-canvas">
      {#if isBrowseOpen}
        <button
          type="button"
          class="panel-backdrop"
          aria-label="Close panel"
          data-testid="browse-backdrop"
          tabindex="-1"
          on:click={handleBrowseBackdropClick}
        ></button>
      {/if}

      {#if isDiagnosticsOpen}
        <IssuesPanel groups={diagnosticGroups} onClose={closeDiagnosticsPanel} />
      {/if}

      {#if isBrowseOpen}
        <div
          bind:this={browsePanel}
          id="browse-panel"
          class="browse-panel"
          data-testid="browse-panel"
          tabindex="-1"
        >
          <label class="browse-search">
            <svg class="icon" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="7" cy="7" r="4.5"></circle>
              <path d="M10.5 10.5 14 14"></path>
            </svg>
            <input
              bind:this={browseSearchInput}
              type="text"
              class="browse-search__input"
              role="combobox"
              aria-label="Search tours"
              aria-autocomplete="list"
              aria-controls="browse-results"
              aria-expanded={browseItems.length > 0}
              aria-activedescendant={activeBrowseSlug === null ? undefined : `browse-option-${activeBrowseSlug}`}
              autocomplete="off"
              placeholder="Search titles, steps and diagrams"
              data-testid="browse-search-input"
              value={browseSearch}
              on:input={handleBrowseSearchInput}
            />
          </label>

          {#if data.sourceTarget.kind === "file"}
            <p class="browse-panel__notice" data-testid="preview-target-notice">
              Previewing {data.sourceTarget.label}
            </p>
          {/if}

          <p class="visually-hidden" role="status">
            {browseSearch.length > 0 ? `${browseItems.length} tour${browseItems.length === 1 ? "" : "s"} found` : ""}
          </p>

          {#if browseItems.length === 0}
            <div class="browse-empty-state" data-testid="browse-empty-state">
              <p>No tours match "{browseSearch}".</p>
            </div>
          {:else}
            <div id="browse-results" class="browse-results" data-testid="browse-tree" role="listbox" aria-label="Browse tours">
              {#each browseSections as section (section.id)}
                <section
                  class="browse-section"
                  data-testid={section.id === "favorites" ? "browse-favorites" : undefined}
                >
                  <p class="browse-section__label">{section.title}</p>
                  <div>
                    {#each section.items as item (`${section.id}:${item.slug}`)}
                      <div
                        class:browse-row--active={item.slug === activeBrowseSlug}
                        class="browse-row"
                        data-testid={readBrowseRowTestId(section.id)}
                        data-tour-slug={item.slug}
                      >
                        <button
                          type="button"
                          role="option"
                          id={`browse-option-${item.slug}`}
                          class="browse-row__action"
                          aria-selected={item.slug === activeBrowseSlug}
                          on:click={() => void openBrowseItem(item.slug)}
                          on:focus={() => setActiveBrowseSlug(item.slug)}
                          on:mousemove={() => setActiveBrowseSlug(item.slug)}
                        >
                          <span class="browse-row__title">{item.title}</span>
                          {#if item.match === null}
                            <span class="browse-row__path">{item.sourcePath}</span>
                          {:else}
                            <span class="browse-row__path" data-testid="browse-match">
                              <strong>{readMatchPlace(item.match.stepNumber)}:</strong>
                              {item.match.before}<mark>{item.match.text}</mark>{item.match.after}
                            </span>
                          {/if}
                          <span class="browse-row__meta">{formatStepCount(item.stepCount)}</span>
                        </button>
                        <button
                          type="button"
                          class="browse-row__favorite"
                          data-testid="favorite-toggle"
                          aria-pressed={isFavorite(item.slug)}
                          aria-label={`Toggle favorite for ${item.title}`}
                          on:click|preventDefault|stopPropagation={() => toggleFavorite(item.slug)}
                        >
                          <svg class="icon" viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M8 1.800l1.900 3.900 4.300.6-3.100 3 .7 4.300L8 11.600l-3.800 2 .7-4.300-3.100-3 4.300-.6z"></path>
                          </svg>
                        </button>
                      </div>
                    {/each}
                  </div>
                </section>
              {/each}
            </div>
          {/if}
        </div>
      {/if}

      <main class="app-main">
        <slot />
      </main>
    </div>
  </div>

  {#if isShortcutsOpen}
    <ShortcutsDialog searchKey={browseShortcutHint} onClose={() => (isShortcutsOpen = false)} />
  {/if}
</div>
