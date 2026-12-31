<script lang="ts">
  import { setContext } from 'svelte';
  import {
    AttachmentInput,
    DataTable,
    Lookup,
    Schedule,
    TagInput,
    toast,
    Toaster,
  } from '../src/index';
  import Theme from './theme.svelte';

  const { tagged, used, others }: { tagged?: boolean; used?: string[]; others?: boolean } = $props();
  const people = [
    { id: 1, name: 'Ana', group: 'Adults' },
    { id: 2, name: 'Bia', group: 'Adults' },
  ];
  const columns = [{ key: 'name', title: 'Name' }];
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
  let rows = $state.raw(people);
  export function rename() {
    rows = [{ ...people[0], name: 'Ann' }, people[1]];
  }
  export function say(text: string) {
    return toast({ text, duration: 0 });
  }
</script>

{#snippet option(record: { name: string })}
  <div class="mine">
    {record.name}
    <Theme />
    {sign}
    <button type="button" onclick={() => used!.push(record.name)}>i</button>
  </div>
{/snippet}
{#snippet selected(record: { name: string })}<b>{record.name}{sign}</b>{/snippet}
{#snippet group(name: string)}<i>{name.toUpperCase()}</i>{/snippet}
{#snippet empty({ text }: { text: string })}<u>no {text}</u>{/snippet}
{#snippet tag(record: string | { name: string }, { isNew }: { isNew: boolean })}
  <em>{typeof record === 'string' ? record : record.name}{isNew ? '?' : ''}</em>
{/snippet}

{#snippet item(file: { name: string }, { status }: { status: string })}
  <em>{file.name} {status}</em>
{/snippet}
{#snippet message(shown: { text: string })}<em>{shown.text}</em>{/snippet}

{#snippet cell(record: object, { value }: { value: unknown })}<em>{value}</em>{/snippet}
{#snippet title(column: { title: string })}<i>{column.title.toUpperCase()}</i>{/snippet}
{#snippet nobody()}<u>nobody</u>{/snippet}
{#snippet failure()}<s>down</s>{/snippet}

{#snippet appointment(item: { title: string })}<b class="booked">{item.title}</b>{/snippet}
{#snippet resource(item: { name: string })}<b class="column">{item.name.toUpperCase()}</b>{/snippet}

{#if others}
  <Schedule
    date="2026-12-24"
    displayZone="UTC"
    resources={[{ id: 1, name: 'Ana' }]}
    appointments={[
      { id: 1, start: '2026-12-24T09:00:00Z', end: '2026-12-24T10:00:00Z', resource: 1, title: 'x' },
    ]}
    {appointment}
    {resource}
  />
  <DataTable {columns} {rows} {cell} {title} />
  <DataTable {columns} rows={[]} empty={nobody} />
  <DataTable {columns} load={() => Promise.reject(new Error('down'))} {failure} />
  <AttachmentInput value={[{ id: 1, name: 'exam.pdf' }]} {item} />
  <Toaster {message} />
{:else if tagged}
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
