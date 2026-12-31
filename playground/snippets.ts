// What "Getting started" shows for each framework: the same field, a delivery date with a calendar.

const sheets = ['theme', 'date-input', 'picker', 'calendar'];

const imports = (name: string) =>
  sheets.map((sheet) => `import '@luanui/${name}/${sheet}.css';`).join('\n');

export const frameworks = [
  {
    id: 'react',
    name: 'React',
    needs: 'React 18 or later.',
    where: 'Once, such as in the entry file of the application:',
    styles: imports('react'),
    file: 'DeliveryDate.jsx',
    example: `import { useState } from 'react';
import { DateInput, calendar } from '@luanui/react';

const picker = calendar();

export function DeliveryDate() {
  const [date, setDate] = useState(null);

  return (
    <>
      <label htmlFor="delivery">Delivery date</label>
      <DateInput
        inputId="delivery"
        value={date}
        picker={picker}
        onValueChange={({ value }) => setDate(value)}
      />
    </>
  );
}`,
  },
  {
    id: 'angular',
    name: 'Angular',
    needs: 'Angular 21 or later, with @angular/forms.',
    where: 'In src/styles.css, or the stylesheet your angular.json names:',
    styles: sheets.map((sheet) => `@import '@luanui/angular/${sheet}.css';`).join('\n'),
    file: 'delivery-date.ts',
    example: `import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DateInput, DateInputForms, calendar } from '@luanui/angular';

@Component({
  selector: 'app-delivery-date',
  imports: [DateInput, DateInputForms, ReactiveFormsModule],
  template: \`
    <label for="delivery">Delivery date</label>
    <lu-date-input inputId="delivery" [formControl]="date" [picker]="picker" />
  \`,
})
export class DeliveryDate {
  date = new FormControl<string | null>(null);
  picker = calendar();
}`,
  },
  {
    id: 'vue',
    name: 'Vue',
    needs: 'Vue 3.5 or later.',
    where: 'Once, such as in the entry file of the application:',
    styles: imports('vue'),
    file: 'DeliveryDate.vue',
    example: `<script setup>
import { ref } from 'vue';
import { DateInput, calendar } from '@luanui/vue';

const date = ref(null);
const picker = calendar();
</script>

<template>
  <label for="delivery">Delivery date</label>
  <DateInput v-model="date" input-id="delivery" :picker="picker" />
</template>`,
  },
  {
    id: 'svelte',
    name: 'Svelte',
    needs: 'Svelte 5.14.3 or later.',
    where: 'Once, such as in the root component of the application:',
    styles: imports('svelte'),
    file: 'DeliveryDate.svelte',
    example: `<script>
  import { DateInput, calendar } from '@luanui/svelte';

  const picker = calendar();
  let date = $state(null);
</script>

<label for="delivery">Delivery date</label>
<DateInput
  inputId="delivery"
  value={date}
  {picker}
  onValueChange={(change) => (date = change.value)}
/>`,
  },
  {
    id: 'webcomponent',
    name: 'Web Components',
    needs: 'Any page built with a bundler, such as Vite, which resolves the imports below.',
    where: 'In a module of the page:',
    styles: imports('webcomponent'),
    file: 'index.html',
    example: `<label for="delivery">Delivery date</label>
<lu-date-input input-id="delivery"></lu-date-input>

<script type="module">
  import { calendar } from '@luanui/webcomponent';

  const input = document.querySelector('lu-date-input');
  input.picker = calendar();
  input.onValueChange = ({ value }) => console.log(value);
</script>`,
  },
];
