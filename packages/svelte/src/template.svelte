<!-- Draws one snippet of the application in a place of the component. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  const { snippet, args }: { snippet: () => Snippet<unknown[]> | undefined; args: unknown[] } =
    $props();
  // Read from the application each time, so a replaced snippet is drawn.
  const current = $derived(snippet());
</script>

{@render current?.(args[0], args[1])}
