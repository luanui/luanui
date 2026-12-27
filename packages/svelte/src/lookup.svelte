<!-- The Lookup, with snippets for its content. -->
<script lang="ts">
  import { getAllContexts, onDestroy, type Snippet } from 'svelte';
  import Base from '../../../output/svelte/src/lookup/lookup.svelte';
  import { createSnippets } from './templates';

  const {
    option,
    selected,
    group,
    empty,
    ...rest
  }: Record<string, unknown> & {
    option?: Snippet<unknown[]>;
    selected?: Snippet<unknown[]>;
    group?: Snippet<unknown[]>;
    empty?: Snippet<unknown[]>;
  } = $props();
  const snippets = createSnippets(getAllContexts(), () => ({ option, selected, group, empty }));
  onDestroy(snippets.destroy);
</script>

<Base {...rest} {...snippets.functions()} />
