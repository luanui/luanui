import { copyFileSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';

const pages = [
  'date-input',
  'date-time-input',
  'time-input',
  'time-select',
  'date-range-input',
  'lookup',
  'tag-input',
  'masked-input',
  'number-input',
  'attachment-input',
  'toast',
  'time-range',
  'schedule',
  'signature-input',
  'data-table',
];

export default defineConfig({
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
});
