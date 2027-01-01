import { createElement, type FunctionComponent } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString as renderReact } from 'react-dom/server';
import { createSSRApp, h, type Component } from 'vue';
import { renderToString as renderVue } from 'vue/server-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as react from '../../output/react/src/index';
import * as vue from '../../output/vue/src/index';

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

  it('writes a Time Range once it is on the page', async () => {
    const { page, said } = await hydrate('TimeRange', { value: { start: '08:00', end: '14:30' } });

    const ends = () => page.querySelectorAll('input:not([type=hidden])')[1];
    await vi.waitFor(() => expect(ends()).toHaveProperty('value', '14:30'));
    expect(said).toEqual([]);
  });
});
