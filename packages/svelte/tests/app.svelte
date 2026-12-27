<script lang="ts">
  import { setContext } from 'svelte';
  import { Lookup, TagInput } from '../src/index';
  import Theme from './theme.svelte';

  const { tagged, used }: { tagged: boolean; used: string[] } = $props();
  const people = [
    { id: 1, name: 'Ana', group: 'Adults' },
    { id: 2, name: 'Bia', group: 'Adults' },
  ];
  setContext('theme', 'dark');
  let sign = $state('*');
  let templates = $state(true);
  let value = $state.raw<unknown[]>([1, { new: 'pollen' }]);

  export function mark(next: string) {
    sign = next;
  }
  export function plain() {
    templates = false;
  }
  export function drop() {
    value = [];
  }
</script>

{#snippet option(record: { name: string })}
  <div class="mine">
    {record.name}
    <Theme />
    {sign}
    <button type="button" onclick={() => used.push(record.name)}>i</button>
  </div>
{/snippet}
{#snippet selected(record: { name: string })}<b>{record.name}{sign}</b>{/snippet}
{#snippet group(name: string)}<i>{name.toUpperCase()}</i>{/snippet}
{#snippet empty({ text }: { text: string })}<u>no {text}</u>{/snippet}
{#snippet tag(record: string | { name: string }, { isNew }: { isNew: boolean })}
  <em>{typeof record === 'string' ? record : record.name}{isNew ? '?' : ''}</em>
{/snippet}

{#if tagged}
  <TagInput options={people} allow="both" {value} {tag} />
{:else}
  <Lookup
    options={people}
    locale="en-US"
    option={templates ? option : undefined}
    selected={templates ? selected : undefined}
    group={templates ? group : undefined}
    empty={templates ? empty : undefined}
  />
{/if}
