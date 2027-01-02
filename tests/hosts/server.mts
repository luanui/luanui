// Runs in Node, where there is no document, as a server does. A test of the browser asks for a page,
// and hydrates what comes back.
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import type { BrowserCommand } from 'vitest/node';

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));
// Loaded by a Vite of its own, as that of an application that renders on a server. The one of the
// tests is set up for the browser, and does not load what Angular asks of Node.
let server: Promise<ViteDevServer> | undefined;
async function load(id: string) {
  server ||= createServer({
    configFile: false,
    logLevel: 'silent',
    plugins: [svelte({ configFile: false })],
    // Nothing to watch or to serve, so nothing keeps the run from ending.
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  return (await server).ssrLoadModule(id);
}

/** Makes a page with another language and zone, and gives those of this computer back. */
async function elsewhere<Made>(locale: string, timeZone: string, make: () => Made | Promise<Made>) {
  const Real = Intl.DateTimeFormat;
  const language = Object.getOwnPropertyDescriptor(navigator, 'language');
  Intl.DateTimeFormat = function (given?: string, wanted?: Intl.DateTimeFormatOptions) {
    return new Real(given ?? locale, { ...wanted, timeZone: wanted?.timeZone ?? timeZone });
  } as typeof Intl.DateTimeFormat;
  Object.defineProperty(navigator, 'language', { configurable: true, get: () => locale });
  try {
    return await make();
  } finally {
    Intl.DateTimeFormat = Real;
    if (language) Object.defineProperty(navigator, 'language', language);
    else delete (navigator as { language?: string }).language;
  }
}

export const renderSvelte: BrowserCommand<
  [name: string, options: object, locale: string, timeZone: string]
> = async (_context, name, options, locale, timeZone) => {
  const { render } = await load('svelte/server');
  const components = await load(path('../../output/svelte/src/index.ts'));
  return elsewhere(locale, timeZone, () => {
    return render(components[name], { props: options }).body as string;
  });
};

/** Gives the whole document, and what Angular complained about while it made it. */
export const renderAngular: BrowserCommand<
  [name: string, options: object, locale: string, timeZone: string]
> = async (_context, name, options, locale, timeZone) => {
  // The compiler first, which the packages of Angular need outside its CLI.
  await load('@angular/compiler');
  const { renderApplication, provideServerRendering } = await load('@angular/platform-server');
  const { start } = await load(path('./angular-page.ts'));
  const said: string[] = [];
  const real = { warn: console.warn, error: console.error };
  console.warn = console.error = (...given: unknown[]) => void said.push(given.join(' '));
  try {
    const html: string = await elsewhere(locale, timeZone, () =>
      renderApplication(
        (context: unknown) => start(name, options, [provideServerRendering()], context),
        { document: '<html><head></head><body><app-root></app-root></body></html>', url: '/' },
      ),
    );
    return { html, said };
  } finally {
    Object.assign(console, real);
  }
};
