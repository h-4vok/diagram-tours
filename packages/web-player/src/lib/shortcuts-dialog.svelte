<svelte:options runes={false} />

<script lang="ts">
  import { onMount } from "svelte";

  export let onClose: () => void;
  export let searchKey: string;

  let dialog: HTMLDialogElement;

  $: shortcuts = [
    { action: "Previous or next step", keys: ["←", "→"] },
    { action: "First or last step", keys: ["Home", "End"] },
    { action: "Search tours and steps", keys: ["/", searchKey] },
    { action: "Pick a search result", keys: ["↑", "↓", "Enter"] },
    { action: "Zoom at the pointer", keys: [`${searchKey.split(" ")[0]} Scroll`] },
    { action: "Move around the diagram", keys: ["Drag"] },
    { action: "Close a panel", keys: ["Esc"] },
    { action: "Show these shortcuts", keys: ["?"] }
  ];

  // The native modal brings the focus trap, Escape and the return of focus.
  onMount(() => dialog.showModal());

  function closeOnBackdrop(event: MouseEvent): void {
    if (event.target === dialog) {
      dialog.close();
    }
  }
</script>

<dialog
  bind:this={dialog}
  class="shortcuts"
  data-testid="shortcuts-dialog"
  aria-labelledby="shortcuts-title"
  on:close={onClose}
  on:click={closeOnBackdrop}
>
  <div class="shortcuts__body">
    <header class="shortcuts__header">
      <h2 id="shortcuts-title" class="shortcuts__title">Keyboard shortcuts</h2>
      <button type="button" class="shortcuts__close" aria-label="Close shortcuts" on:click={() => dialog.close()}>
        <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13"></path></svg>
      </button>
    </header>
    <dl class="shortcuts__list">
      {#each shortcuts as shortcut (shortcut.action)}
        <div class="shortcuts__row">
          <dt>{shortcut.action}</dt>
          <dd>
            {#each shortcut.keys as key (key)}<kbd class="shortcuts__key">{key}</kbd>{/each}
          </dd>
        </div>
      {/each}
    </dl>
  </div>
</dialog>
