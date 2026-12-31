<!-- The Toaster, with a snippet for the content of each message. -->
<script lang="ts">
  import { getAllContexts, onDestroy, type Snippet } from 'svelte';
  import Base from '../../../output/svelte/src/toaster/toaster.svelte';
  import { createSnippets } from './templates';

  const { message, ...rest }: Record<string, unknown> & { message?: Snippet<unknown[]> } = $props();
  const snippets = createSnippets(getAllContexts(), () => ({ message }));
  onDestroy(snippets.destroy);
</script>

<Base {...rest} {...snippets.functions()} />