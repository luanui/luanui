<!-- The Tag Input, with snippets for its content. -->
<script lang="ts">
  import { getAllContexts, onDestroy, type Snippet } from 'svelte';
  import Base from '../../../output/svelte/src/tag-input/tag-input.svelte';
  import { createSnippets } from './templates';

  const {
    option,
    tag,
    group,
    empty,
    ...rest
  }: Record<string, unknown> & {
    option?: Snippet<unknown[]>;
    tag?: Snippet<unknown[]>;
    group?: Snippet<unknown[]>;
    empty?: Snippet<unknown[]>;
  } = $props();
  const snippets = createSnippets(getAllContexts(), () => ({ option, tag, group, empty }));
  onDestroy(snippets.destroy);
</script>

<Base {...rest} {...snippets.functions()} />
