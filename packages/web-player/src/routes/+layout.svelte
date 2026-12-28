<script lang="ts">
  import { afterNavigate, goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { toast } from "svelte-sonner";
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
    readStoredRecentSlugs,
    rememberRecentSlug,
    writeStoredRecentSlugs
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
  import { startLiveReload } from "$lib/live-reload";
  import type { SourceTargetInfo } from "$lib/source-target";
  import { decodeHashPath } from "$lib/static-hash";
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
  let homeHref: string = resolve("/");

  // A static build keeps the tour in the hash, so the destination pathname would be the path of the file.
  afterNavigate(() => {
    currentPathname = readCurrentPathname();
  });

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
      currentSlug: activeSlug,
      items: browseItems
    });
    activeInteractionContext = readActiveInteractionContext({
      isBrowseOpen,
      isDiagnosticsOpen
    });
  }

  async function openBrowsePalette(): Promise<void> {
    if (isBrowseOpen) {
      await tick();
      focusBrowseEntry();

      return;
    }

    closeDiagnostics();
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

  function toggleDiagnostics(): void {
    if (isDiagnosticsOpen) {
      closeDiagnostics();

      return;
    }

    closeBrowse();
    isDiagnosticsOpen = true;
  }

  function closeBrowse(): void {
    isBrowseOpen = false;
    browseSearch = "";
    activeBrowseSlug = null;
    browseOpenedForPath = null;
  }

  function closeDiagnostics(): void {
    isDiagnosticsOpen = false;
  }

  async function copyDiagnosticReference(reference: string): Promise<void> {
    await navigator.clipboard.writeText(reference);
    toast.success("Reference copied to clipboard.");
  }

  function handleBrowseBackdropClick(): void {
    if (Date.now() - browseOpenedAt < 150) {
      return;
    }

    closeBrowse();
    closeDiagnostics();
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (isBrowseShortcut(event)) {
      event.preventDefault();
      void openBrowsePalette();

      return;
    }

    if (handleOverlayEscape(event.key, isBrowseOpen, isDiagnosticsOpen)) {
      return;
    }

    handleBrowsePaletteKeydown(event);
  }

  function handleExternalBrowseToggle(): void {
    void openBrowsePalette();
  }

  onMount(() => {
    favoriteSlugs = readStoredFavoriteSlugs(window.localStorage);
    recentSlugs = readStoredRecentSlugs(window.localStorage);
    browseShortcutHint = isMacPlatform(window.navigator) ? "Cmd K" : "Ctrl K";
    currentPathname = readCurrentPathname();
    previousPathname = currentPathname;
    isHydrated = true;
    homeHref = readHomeHref();
    rememberActiveSlug(activeSlug);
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
    closeDiagnostics();
    rememberActiveSlug(activeSlug);
  }

  function handleBrowseSearchInput(event: Event): void {
    browseSearch = (event.currentTarget as HTMLInputElement).value;
  }

  function toggleFavorite(slug: string): void {
    favoriteSlugs = toggleFavoriteSlug(favoriteSlugs, slug);
    writeStoredFavoriteSlugs(window.localStorage, favoriteSlugs);
  }

  function isFavorite(slug: string): boolean {
    return favoriteSlugs.includes(slug);
  }

  async function navigateToBrowseSlug(slug: string): Promise<void> {
    if (isStaticRuntime()) {
      closeBrowse();
      window.location.hash = `/${slug}`;
      currentPathname = `/${slug}`;
      return;
    }

    const nextPathname = resolve(`/${slug}`);

    closeBrowse();
    currentPathname = nextPathname;
    await goto(resolve(`/${slug}`));
  }

  function handleHashChange(): void {
    currentPathname = readCurrentPathname();
  }

  function setActiveBrowseSlug(slug: string): void {
    activeBrowseSlug = slug;
  }

  function readActiveSlug(pathname: string): string | null {
    const slug = pathname.replace(/^\/+/, "");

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
    closeDiagnostics();

    return true;
  }

  function isBrowseShortcut(event: KeyboardEvent): boolean {
    if (isEditingField(document.activeElement)) {
      return false;
    }

    return isMetaBrowseShortcut(event) || isSlashBrowseShortcut(event);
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

  function readFolder(sourcePath: string): string {
    return sourcePath.split("/").slice(0, -1).join(" / ");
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

  function readStepCountLabel(stepCount: number): string {
    return `${stepCount} step${stepCount === 1 ? "" : "s"}`;
  }

  function readHomeHref(): string {
    return isStaticRuntime() ? `#/${data.collection.entries.at(0)?.slug}` : resolve("/");
  }

  function readCurrentPathname(): string {
    return isStaticRuntime() ? readHashPath(window.location.hash) : page.url.pathname;
  }

  function readHashPath(hash: string): string {
    const path = decodeHashPath(hash.slice(1).split("?", 1)[0] ?? "");
    return path.length === 0 ? "/" : path;
  }

  function isStaticRuntime(): boolean {
    return import.meta.env.PUBLIC_DIAGRAM_TOUR_STATIC === "true" ||
      "__DIAGRAM_TOUR_DATA__" in window;
  }

  function rememberActiveSlug(slug: string | null): void {
    if (!isHydrated || slug === null) {
      return;
    }

    recentSlugs = rememberRecentSlug(recentSlugs, slug);
    writeStoredRecentSlugs(window.localStorage, recentSlugs);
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
    if (event.key !== "Enter" || slug === null) {
      return;
    }

    event.preventDefault();
    void navigateToBrowseSlug(slug);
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
        <a href={homeHref} class="topbar__brand">diagram-tours</a>
        <p class="topbar__breadcrumbs" data-testid="topbar-breadcrumbs">
          {#if activeEntry !== null}
            {#if readFolder(activeEntry.sourcePath).length > 0}{readFolder(activeEntry.sourcePath)} /{/if}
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
          type="button"
          class="diagnostics-trigger"
          data-testid="diagnostics-trigger"
          aria-expanded={isDiagnosticsOpen}
          aria-controls="diagnostics-panel"
          on:click={toggleDiagnostics}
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
        <a
          class="topbar__link"
          href="https://github.com/h-4vok/diagram-tours"
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </a>
        <a
          class="topbar__link"
          href="https://github.com/h-4vok/diagram-tours/tree/main/docs"
          target="_blank"
          rel="noreferrer"
        >
          Docs
        </a>
        <a
          class="topbar__link"
          href="https://christianguzman.uk"
          target="_blank"
          rel="noreferrer"
        >
          Blog
        </a>
      </div>
    </header>

    <div class="app-canvas">
      {#if isBrowseOpen || isDiagnosticsOpen}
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
        <section
          id="diagnostics-panel"
          class="diagnostics-panel"
          data-testid="diagnostics-panel"
          aria-label="Issues"
        >
          <header class="diagnostics-panel__header">
            <h2 class="diagnostics-panel__title">
              {diagnosticIssueCount === 0 ? "All clear" : "Issues"}
            </h2>
            <p class="diagnostics-panel__copy" data-testid="diagnostics-summary">
              {diagnosticIssueCount > 0
                ? `${diagnosticIssueCount} issue${diagnosticIssueCount === 1 ? "" : "s"} across ${diagnosticGroups.length} source file${diagnosticGroups.length === 1 ? "" : "s"} in current workspace.`
                : "No issues found in current workspace."}
            </p>
          </header>

          {#if diagnosticGroups.length > 0}
            <div class="diagnostics-list" data-testid="diagnostics-list">
              {#each diagnosticGroups as group (group.path)}
                <section class="diagnostics-group" data-testid="diagnostics-group">
                  <div class="diagnostics-group__summary">
                    <code class="diagnostics-group__path">{group.path}</code>
                    <p data-testid="diagnostics-group-count">
                      {group.issueCount} issue{group.issueCount === 1 ? "" : "s"}
                    </p>
                    <button
                      type="button"
                      class="text-button"
                      data-testid="diagnostics-copy-path"
                      aria-label={`Copy ${group.path}`}
                      on:click={() => void copyDiagnosticReference(group.path)}
                    >
                      Copy path
                    </button>
                  </div>

                  {#each group.issues as issue, index (`${group.path}:${index}`)}
                    <article class="diagnostics-item" data-testid="diagnostics-item">
                      <p class="diagnostics-item__error">{issue.summary}</p>
                      {#if issue.code !== null}
                        <code class="diagnostics-item__code">{issue.code}</code>
                      {/if}
                      {#if issue.detail !== null}
                        <p class="diagnostics-item__detail">{issue.detail}</p>
                      {/if}
                      <code class="diagnostics-item__path">{issue.reference}</code>
                      <button
                        type="button"
                        class="text-button"
                        data-testid="diagnostics-copy-reference"
                        aria-label={`Copy ${issue.reference}`}
                        on:click={() => void copyDiagnosticReference(issue.reference)}
                      >
                        Copy reference
                      </button>
                    </article>
                  {/each}
                </section>
              {/each}
            </div>
          {/if}
        </section>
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
              placeholder="Search tours, diagrams, or folders..."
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

          {#if browseItems.length === 0}
            <div class="browse-empty-state" data-testid="browse-empty-state">
              <p>No tours match "{browseSearch}".</p>
            </div>
          {:else}
            <div class="browse-results" data-testid="browse-tree" role="listbox" aria-label="Browse tours">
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
                          class="browse-row__action"
                          aria-selected={item.slug === activeBrowseSlug}
                          on:click={() => void navigateToBrowseSlug(item.slug)}
                          on:focus={() => setActiveBrowseSlug(item.slug)}
                          on:mousemove={() => setActiveBrowseSlug(item.slug)}
                        >
                          <span class="browse-row__title">{item.title}</span>
                          <span class="browse-row__path">{item.sourcePath}</span>
                          <span class="browse-row__meta">{readStepCountLabel(item.stepCount)}</span>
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
</div>
