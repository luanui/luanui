<script lang="ts">
  import * as library from '../../output/svelte/src/index';
  import { keepValue, type Component, type Options } from './host';

  const { initial, component }: { initial: Options; component: Component } = $props();
  // svelte-ignore state_referenced_locally
  const Input = library[component];
  // svelte-ignore state_referenced_locally
  let options = $state.raw(initial);

  export function set(next: Options) {
    options = { ...options, ...next };
  }

  const props = $derived(keepValue(options, (value) => set({ value })));
</script>

<Input {...props} />
