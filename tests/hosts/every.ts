// Every framework, for the components whose tests do not handle a field.
import { start as angular } from './angular';
import type { Start } from './host';
import { start as react } from './react';
import { start as svelte } from './svelte';
import { start as vue } from './vue';
import { start as webcomponent } from './webcomponent';

export const frameworks: [string, Start][] = [
  ['react', react],
  ['vue', vue],
  ['svelte', svelte],
  ['angular', angular],
  ['webcomponent', webcomponent],
];
