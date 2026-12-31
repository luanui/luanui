<!-- The Schedule, with snippets for its appointments and the titles of its columns. -->
<script lang="ts">
  import { getAllContexts, onDestroy, type Snippet } from 'svelte';
  import Base from '../../../output/svelte/src/schedule/schedule.svelte';
  import { createSnippets } from './templates';

  const {
    appointment,
    resource,
    ...rest
  }: Record<string, unknown> & {
    appointment?: Snippet<unknown[]>;
    resource?: Snippet<unknown[]>;
  } = $props();
  const snippets = createSnippets(getAllContexts(), () => ({ appointment, resource }));
  onDestroy(snippets.destroy);
</script>

<Base {...rest} {...snippets.functions()} />