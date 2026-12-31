import { afterEach, expect, test, vi } from 'vitest';
import { createTemplates, templateArgs, type Drawn } from '../../src/core/templates';

afterEach(() => document.body.replaceChildren());

const ana = { name: 'Ana' };
const column = { key: 'name', title: 'Name' };
const retry = () => {};

function open() {
  const box = document.body.appendChild(document.createElement('div'));
  box.className = 'lu-lookup';
  const changed = vi.fn<(drawn: Drawn[]) => void>();
  const templates = createTemplates(changed);
  const latest = () => changed.mock.lastCall![0];
  return { box, changed, templates, latest };
}
const next = () => new Promise((resolve) => setTimeout(resolve));

test('gives a place for each template, with its arguments', async () => {
  const { box, templates, latest } = open();
  const { render } = templates;
  box.append(
    render.renderOption(ana, { text: 'a' }),
    render.renderSelected(ana),
    render.renderTag(ana, { isNew: true }),
    render.renderGroup('Adults'),
    render.renderEmpty({ text: 'zz' }),
    render.renderItem(ana, { status: 'saved' }),
    render.renderMessage(ana),
    render.renderCell(ana, { column, value: 'Ana' }),
    render.renderTitle(column),
    render.renderAppointment(ana),
    render.renderResource(ana),
    render.renderFailure({ retry }),
  );
  await next();
  expect(latest().map(templateArgs)).toEqual([
    [ana, { text: 'a' }],
    [ana],
    [ana, { isNew: true }],
    ['Adults'],
    [{ text: 'zz' }],
    [ana, { status: 'saved' }],
    [ana],
    [ana, { column, value: 'Ana' }],
    [column],
    [ana],
    [ana],
    [{ retry }],
  ]);
});

test('uses the same place again, unless what it shows changed', async () => {
  const { box, changed, templates } = open();
  const { render } = templates;
  const first = render.renderOption(ana, { text: '' });
  // The same record twice at once takes two places.
  const twice = render.renderOption(ana, { text: '' });
  box.append(first, twice);
  await next();
  expect(twice).not.toBe(first);
  expect(render.renderOption(ana, { text: '' })).toBe(first);
  box.replaceChildren(first, twice);
  await next();
  expect(changed).toHaveBeenCalledTimes(1);
  expect(render.renderOption(ana, { text: 'n' })).not.toBe(first);
});

test('forgets the places that left the screen', async () => {
  const { box, templates, latest } = open();
  box.append(templates.render.renderSelected(ana));
  await next();
  box.replaceChildren();
  await next();
  expect(latest()).toEqual([]);
  box.append(templates.render.renderSelected(ana));
  templates.destroy();
  await next();
  expect(latest()).toEqual([]);
  // Nothing was ever drawn.
  const unused = open();
  unused.templates.destroy();
  expect(unused.latest()).toEqual([]);
});

test('makes the content again when what it shows cannot be compared', async () => {
  const { box, templates } = open();
  const given = { column, value: 1n };
  const first = templates.render.renderCell(ana, given);
  box.append(first);
  await next();
  expect(templates.render.renderCell(ana, given)).not.toBe(first);
});
