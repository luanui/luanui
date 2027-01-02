import { createElement, type FunctionComponent } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString as renderReact } from 'react-dom/server';
import { hydrate as hydrateSvelte, unmount, type Component as SvelteComponent } from 'svelte';
import { createSSRApp, h, type Component } from 'vue';
import { renderToString as renderVue } from 'vue/server-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import * as react from '../../output/react/src/index';
import * as svelte from '../../output/svelte/src/index';
import * as vue from '../../output/vue/src/index';
import { start } from '../hosts/angular-page';
import { tags, type Component as Name } from '../hosts/host';

declare module 'vitest/browser' {
  interface BrowserCommands {
    renderSvelte(name: string, options: object, locale: string, timeZone: string): Promise<string>;
    renderAngular(
      name: string,
      options: object,
      locale: string,
      timeZone: string,
    ): Promise<{ html: string; said: string[] }>;
  }
}

// The server and the browser that hydrates its page often have another language, region and zone. The
// same code runs here as both, with what the device says replaced.
const Real = Intl.DateTimeFormat;

function device(locale: string, timeZone: string) {
  Intl.DateTimeFormat = function (given?: string, options?: Intl.DateTimeFormatOptions) {
    return new Real(given ?? locale, { ...options, timeZone: options?.timeZone ?? timeZone });
  } as typeof Intl.DateTimeFormat;
  Object.defineProperty(navigator, 'language', { configurable: true, get: () => locale });
}

const server = () => device('en-US', 'America/New_York');
const client = () => device('pt-BR', 'Asia/Tokyo');

async function settle() {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  }
}

/** What a server renders, hydrated in a browser. Gives the page and what was complained about. */
type Hydrate = (name: string, options: object) => Promise<{ page: HTMLElement; said: unknown[] }>;

let remove: (() => void) | undefined;

function listen() {
  const said: unknown[] = [];
  for (const level of ['warn', 'error'] as const) {
    vi.spyOn(console, level).mockImplementation((...given) => void said.push(given.join(' ')));
  }
  return said;
}

function pageOf(html: string) {
  const page = document.createElement('div');
  page.innerHTML = html;
  document.body.append(page);
  return page;
}

const targets: Record<string, Hydrate> = {
  async angular(name, options) {
    const sent = JSON.parse(JSON.stringify(options));
    const made = await commands.renderAngular(name, sent, 'en-US', 'America/New_York');
    // The whole body, with the mark and the data that hydration reads.
    const { body } = new DOMParser().parseFromString(made.html, 'text/html');
    document.body.append(...body.childNodes);
    const page = document.querySelector<HTMLElement>('app-root')!;
    client();
    const said = listen();
    said.push(...made.said);
    // What the server drew, which hydration keeps. Angular would draw again what it could not.
    const drawn = [...page.querySelectorAll(`${tags[name as Name]} *`)];
    expect(drawn).not.toEqual([]);
    const app = await start(name as Name, options);
    remove = () => app.destroy();
    await app.whenStable();
    await settle();
    expect(drawn.filter((node) => !node.isConnected)).toEqual([]);
    return { page, said };
  },
  async svelte(name, options) {
    const component = svelte[name as 'DateInput'] as unknown as SvelteComponent<object>;
    // Made in Node, as on a server. A function of the options cannot be sent there.
    const sent = JSON.parse(JSON.stringify(options));
    const html = await commands.renderSvelte(name, sent, 'en-US', 'America/New_York');
    client();
    const page = pageOf(html);
    const said = listen();
    // Without recovery, a page that does not match what the component draws throws.
    const app = hydrateSvelte(component, { target: page, props: { ...options }, recover: false });
    remove = () => void unmount(app);
    await settle();
    return { page, said };
  },
  async react(name, options) {
    const component = react[name as 'DateInput'] as unknown as FunctionComponent;
    server();
    const html = renderReact(createElement(component, options));
    client();
    const page = pageOf(html);
    const said = listen();
    const root = hydrateRoot(page, createElement(component, options), {
      onRecoverableError: (error) => void said.push(error),
    });
    remove = () => root.unmount();
    await settle();
    return { page, said };
  },
  async vue(name, options) {
    const component = vue[name as 'DateInput'] as Component;
    const app = () => createSSRApp({ render: () => h(component, { ...options }) });
    server();
    const html = await renderVue(app());
    client();
    const page = pageOf(html);
    const said = listen();
    const hydrated = app();
    hydrated.mount(page);
    remove = () => hydrated.unmount();
    await settle();
    return { page, said };
  },
};

describe.each(Object.entries(targets))('server rendering in %s', (_target, hydrate) => {
  afterEach(() => {
    remove?.();
    remove = undefined;
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    Intl.DateTimeFormat = Real;
    delete (navigator as { language?: string }).language;
  });

  const fields = (page: HTMLElement) =>
    Array.from(page.querySelectorAll<HTMLInputElement>('.lu-date-input__field'));

  it.each([
    ['DateInput', '2026-10-31', 'dd/MM/yyyy', 'numeric', '31/10/2026'],
    ['DateTimeInput', '2026-10-31T12:00:00Z', 'dd/MM/yyyy HH:mm', 'numeric', '31/10/2026 21:00'],
    ['TimeInput', '14:30', 'HH:mm', 'numeric', '14:30'],
    ['TimeSelect', '14:30', 'HH:mm', 'none', '14:30'],
  ])('gives the %s the hints of the browser', async (name, value, hint, mode, shown) => {
    const { page, said } = await hydrate(name, { value, showZone: true });
    const [field] = fields(page);

    await vi.waitFor(() => expect(field.value).toBe(shown));
    expect(said).toEqual([]);
    expect(field.placeholder).toBe(hint);
    expect(field.inputMode).toBe(mode);
    expect(field.value).toBe(shown);
    if (name === 'DateTimeInput') {
      expect(page.querySelector('.lu-date-input__zone')!.textContent).toBe('Asia/Tokyo');
    }
  });

  it.each([
    [false, { start: '2026-10-30', end: '2026-10-31' }, 'dd/MM/yyyy', '31/10/2026'],
    [
      true,
      { start: '2026-10-30T12:00:00Z', end: '2026-10-31T12:00:00Z' },
      'dd/MM/yyyy HH:mm',
      '31/10/2026 21:00',
    ],
  ])(
    'gives a period the names and hints of the browser, with time: %s',
    async (withTime, value, hint, shown) => {
      const { page, said } = await hydrate('DateRangeInput', {
        value,
        withTime,
        showZone: true,
      });
      const [, end] = fields(page);

      await vi.waitFor(() => expect(end.value).toBe(shown));
      expect(said).toEqual([]);
      expect(end.getAttribute('aria-label')).toBe('Fim');
      expect(end.placeholder).toBe(hint);
      expect(end.value).toBe(shown);
    },
  );

  it('renders what the options say on the server', async () => {
    const { page, said } = await hydrate('DateInput', {
      value: '2026-10-31',
      locale: 'pt-BR',
      displayFormat: () => 'sábado',
    });

    expect(said).toEqual([]);
    expect(fields(page)[0].placeholder).toBe('dd/MM/yyyy');
  });

  it.each<[string, object, string, string]>([
    ['MaskedInput', { value: '12345', mask: '00-000' }, '.lu-date-input__field', '12-345'],
    [
      'NumberInput',
      { value: '1234.5', decimals: 2, thousands: true },
      '.lu-date-input__field',
      '1,234.5',
    ],
    ['Lookup', { value: 1, options: [{ id: 1, label: 'Ana' }] }, '[role=combobox]', 'Ana'],
    ['TagInput', { value: [1], options: [{ id: 1, label: 'Ana' }] }, '.lu-tag-input', 'Ana'],
    ['AttachmentInput', { value: [{ id: 1, name: 'a.pdf' }] }, '.lu-attachment-input', 'a.pdf'],
    ['SignatureInput', {}, '.lu-signature-input', ''],
    [
      'DataTable',
      { columns: [{ key: 'name', title: 'Name' }], rows: [{ id: 1, name: 'Ana' }] },
      'tbody',
      'Ana',
    ],
    [
      'Schedule',
      {
        date: '2026-10-30',
        appointments: [
          { id: 1, start: '2026-10-30T12:00:00Z', end: '2026-10-30T13:00:00Z', title: 'Ana' },
        ],
      },
      '.lu-schedule',
      'Ana',
    ],
    ['Toaster', {}, '.lu-toaster', ''],
  ])('hydrates the %s', async (name, options, selector, shown) => {
    const { page, said } = await hydrate(name, options);

    await vi.waitFor(() => {
      const found = page.querySelector<HTMLElement>(selector)!;
      expect(found instanceof HTMLInputElement ? found.value : found.textContent).toContain(shown);
    });
    expect(said).toEqual([]);
  });

  it('writes a Time Range once it is on the page', async () => {
    const { page, said } = await hydrate('TimeRange', { value: { start: '08:00', end: '14:30' } });

    const ends = () => page.querySelectorAll('input:not([type=hidden])')[1];
    await vi.waitFor(() => expect(ends()).toHaveProperty('value', '14:30'));
    expect(said).toEqual([]);
  });
});

// A form writes the value through a directive of its own, which also runs on the server.
describe('server rendering in angular, bound to a form', () => {
  afterEach(() => {
    remove?.();
    remove = undefined;
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    Intl.DateTimeFormat = Real;
    delete (navigator as { language?: string }).language;
  });

  const options = [{ id: 1, label: 'Ana' }];
  const day = { format: 'dd/MM/yyyy' };

  it.each<[string, object, string, string]>([
    ['DateInput', { value: '2026-10-31', ...day }, 'input', '31/10/2026'],
    ['DateTimeInput', { value: '2026-10-31T12:00:00Z' }, 'input', '31/10/2026'],
    ['TimeInput', { value: '14:30', format: 'HH:mm' }, 'input', '14:30'],
    ['TimeSelect', { value: '14:30', format: 'HH:mm' }, 'input', '14:30'],
    [
      'DateRangeInput',
      { value: { start: '2026-10-30', end: '2026-10-31' }, ...day },
      'input',
      '30/10/2026',
    ],
    ['MaskedInput', { value: '12345', mask: '00-000' }, '.lu-date-input__field', '12-345'],
    ['NumberInput', { value: '1234.5' }, '.lu-date-input__field', '1'],
    ['Lookup', { value: 1, options }, '[role=combobox]', 'Ana'],
    ['TagInput', { value: [1], options }, '.lu-tag-input', 'Ana'],
    ['AttachmentInput', { value: [{ id: 1, name: 'a.pdf' }] }, '.lu-attachment-input', 'a.pdf'],
    ['TimeRange', { value: { start: '08:00', end: '14:30' } }, 'input', '08:00'],
    ['SignatureInput', { value: null }, '.lu-signature-input', ''],
  ])('hydrates the %s', async (name, given, selector, shown) => {
    const { page, said } = await targets.angular(name, { ...given, bound: true });

    await vi.waitFor(() => {
      const found = page.querySelector<HTMLElement>(selector)!;
      expect(found instanceof HTMLInputElement ? found.value : found.textContent).toContain(shown);
    });
    expect(said).toEqual([]);
  });
});
