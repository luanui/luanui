import { copyFileSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';

const pages = ['date-input', 'date-time-input'];

export default defineConfig(({ command }) => ({
  // Where GitHub Pages serves the site.
  base: command === 'build' ? '/luanui/' : '/',
  plugins: [
    {
      // A file for each page, so that its address works on a static host.
      name: 'pages',
      writeBundle({ dir }) {
        for (const page of pages) {
          mkdirSync(`${dir}/${page}`, { recursive: true });
          copyFileSync(`${dir}/index.html`, `${dir}/${page}/index.html`);
        }
        copyFileSync(`${dir}/index.html`, `${dir}/404.html`);
      },
    },
  ],
}));
