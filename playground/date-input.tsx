/** @jsxImportSource react */
import { Demo } from './demo';
import { DateInputDocs } from './docs';

export const dateInputSections = [
  ['playground', 'Playground'],
  ['frameworks', 'Your framework'],
  ['options', 'Options'],
  ['events', 'Events'],
  ['pickers', 'Pickers and extras'],
  ['formats', 'Formats'],
  ['languages', 'Languages'],
  ['keyboard', 'Keyboard'],
];

export function DateInputPage() {
  return (
    <>
      <div className="hero">
        <h1>Date Input</h1>
        <p>A date input that works the way people type, with a calendar or wheels when wanted.</p>
      </div>
      <section id="playground" aria-label="Playground">
        <Demo />
      </section>
      <DateInputDocs />
    </>
  );
}
