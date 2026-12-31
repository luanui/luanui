<!-- The Attachment Input, with a snippet for the content of each file. -->
<script lang="ts">
  import { getAllContexts, onDestroy, type Snippet } from 'svelte';
  import Base from '../../../output/svelte/src/attachment-input/attachment-input.svelte';
  import { createSnippets } from './templates';

  const { item, ...rest }: Record<string, unknown> & { item?: Snippet<unknown[]> } = $props();
  const snippets = createSnippets(getAllContexts(), () => ({ item }));
  onDestroy(snippets.destroy);
</script>

<Base {...rest} {...snippets.functions()} />