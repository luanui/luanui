/** @jsxImportSource react */
// Content of the application for the templates, with pictures made here, so nothing is requested.
import type { LookupRecord } from '../output/react/src/index';

function picture(name: string): string {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
  const hue = Array.from(name).reduce((sum, letter) => sum + letter.charCodeAt(0) * 7, 0) % 360;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><circle cx='20' cy='20' r='20' fill='hsl(${hue} 60% 40%)'/><text x='20' y='25.5' font-family='system-ui' font-size='15' fill='white' text-anchor='middle'>${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** A picture, the name and, below it, the details. */
export const card = (record: LookupRecord, details = true) => (
  <span className="sample">
    <img src={picture(record.name)} alt="" />
    <span>
      <strong>{record.name}</strong>
      {details && <small>{record.details}</small>}
    </span>
  </span>
);

export const chip = (record: LookupRecord | string) => (
  <span className="sample sample-small">
    <img src={picture(typeof record === 'string' ? record : record.name)} alt="" />
    {typeof record === 'string' ? record : record.name}
  </span>
);
