<svelte:options runes={false} />

<script lang="ts">
  import { toast } from "svelte-sonner";

  import { countDiagnosticIssues, type DiagnosticDisplayGroup } from "$lib/diagnostics";

  export let groups: DiagnosticDisplayGroup[];
  export let onClose: () => void;

  $: issueCount = countDiagnosticIssues(groups);

  function countLabel(count: number, noun: string): string {
    return `${count} ${noun}${count === 1 ? "" : "s"}`;
  }

  // Browsers offer no clipboard outside HTTPS and localhost.
  async function copyReference(reference: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(reference);
      toast.success(`Copied ${reference}`);
    } catch {
      toast.error("Could not copy. Select the text instead.");
    }
  }
</script>

<section id="diagnostics-panel" class="diagnostics-panel" data-testid="diagnostics-panel" aria-label="Issues">
  <header class="diagnostics-panel__header">
    <h2 class="diagnostics-panel__title">{issueCount === 0 ? "All clear" : "Issues"}</h2>
    <button
      type="button"
      class="diagnostics-panel__close"
      data-testid="diagnostics-close"
      aria-label="Close issues"
      title="Close issues"
      on:click={onClose}
    >
      <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13"></path></svg>
    </button>
    <p class="diagnostics-panel__copy" data-testid="diagnostics-summary">
      {issueCount === 0
        ? "Every tour loaded without problems."
        : `${countLabel(issueCount, "issue")} in ${countLabel(groups.length, "file")}. These tours are not shown until they are fixed.`}
    </p>
  </header>

  {#if groups.length > 0}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="diagnostics-list" data-testid="diagnostics-list" role="group" aria-label="Files with issues" tabindex="0">
      {#each groups as group (group.path)}
        <section class="diagnostics-group" data-testid="diagnostics-group">
          <h3 class="diagnostics-group__path">{group.path}</h3>
          {#each group.issues as issue, index (index)}
            <article class="diagnostics-item" data-testid="diagnostics-item">
              {#if issue.place !== null}
                <p class="diagnostics-item__place">{issue.place}</p>
              {/if}
              <p class="diagnostics-item__message">{issue.message}</p>
              <button
                type="button"
                class="text-button"
                data-testid="diagnostics-copy-reference"
                aria-label={`Copy reference ${issue.reference}`}
                title={issue.reference}
                on:click={() => void copyReference(issue.reference)}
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
