<!-- The Data Table, with snippets for its cells, titles and messages. -->
<script lang="ts">
  import { getAllContexts, onDestroy, type Snippet } from 'svelte';
  import Base from '../../../output/svelte/src/data-table/data-table.svelte';
  import { createSnippets } from './templates';

  const {
    cell,
    title,
    empty,
    failure,
    ...rest
  }: Record<string, unknown> & {
    cell?: Snippet<unknown[]>;
    title?: Snippet<unknown[]>;
    empty?: Snippet<unknown[]>;
    failure?: Snippet<unknown[]>;
  } = $props();
  const snippets = createSnippets(getAllContexts(), () => ({ cell, title, empty, failure }));
  onDestroy(snippets.destroy);
</script>

<Base {...rest} {...snippets.functions()} />