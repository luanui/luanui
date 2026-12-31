<!-- Draws one snippet of the application in a place of the component. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  const {
    snippet,
    args: first,
  }: { snippet: () => Snippet<unknown[]> | undefined; args: unknown[] } = $props();
  // svelte-ignore state_referenced_locally
  let args = $state.raw(first);
  /** The same place, with another record. */
  export const update = (next: unknown[]) => (args = next);
  // Read from the application each time, so a replaced snippet is drawn.
  const current = $derived(snippet());
</script>

{@render current?.(args[0], args[1])}
