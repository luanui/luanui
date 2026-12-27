import { describe, expect, test, vi } from 'vitest';
import {
  accessors,
  fold,
  keyOf,
  matchRange,
  searchList,
  splitList,
  type SearchResult,
} from '../../src/core/lookup';
import { createQuery } from '../../src/core/query';
import { lookupTexts } from '../../src/lookup/texts';

describe('records', () => {
  test('are read by the usual names', () => {
    const access = accessors();
    const record = { value: 'sp', label: 'São Paulo', details: 'SP', group: 'South-east' };
    expect(access.id(record)).toBe('sp');
    expect(access.label(record)).toBe('São Paulo');
    expect(access.details(record)).toBe('SP');
    expect(access.group(record)).toBe('South-east');
    expect(access.disabled(record)).toBe(false);
    expect(access.label({ id: 3 })).toBe('3');
    expect(access.id({ name: 'x' })).toBeUndefined();
  });

  test('may be plain texts and numbers', () => {
    const access = accessors();
    expect([access.id(7), access.label(7), access.details(7), access.group('a')]).toEqual([
      7,
      '7',
      '',
      '',
    ]);
    expect(access.disabled('a')).toBe(false);
  });

  test('have identifiers compared as text', () => {
    expect([keyOf(1), keyOf('1'), keyOf(null), keyOf(undefined)]).toEqual(['1', '1', '', '']);
  });
});

describe('search in a list', () => {
  test('ignores case and accents, and finds where the text is', () => {
    expect(fold('São')).toBe('sao');
    expect(matchRange('São Paulo', 'PAU')).toEqual([4, 7]);
    expect(matchRange('Sa\u0303o', 'sao')).toEqual([0, 4]);
    expect(matchRange('Recife', 'x')).toBeNull();
    expect(matchRange('Recife', '')).toBeNull();
  });

  test('gives one part at a time', () => {
    const all = ['a1', 'a2', 'b', 'a3'];
    const matches = (record: string, text: string) => record.startsWith(text);
    expect(searchList(all, matches, { text: 'a', page: 0, size: 2 })).toEqual({
      records: ['a1', 'a2'],
      more: true,
    });
    expect(searchList(all, matches, { text: 'a', page: 1, size: 2 })).toEqual({
      records: ['a3'],
      more: false,
    });
    expect(searchList(all, matches, { text: '', page: 0, size: 9 }).records).toEqual(all);
  });

  test('splits a list by separators and lines', () => {
    expect(splitList(' a, b;c\r\n d ,,', [',', ';'])).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('a search', () => {
  const rules = { delay: 0, min: 2, initial: false };

  function run(answer: (text: string, page: number) => SearchResult | Promise<SearchResult>) {
    const states: string[] = [];
    const failed = vi.fn();
    const query = createQuery(
      (text, page) => answer(text, page),
      (state) => void states.push(state.status),
      failed,
    );
    return { query, states, failed };
  }

  test('waits for enough characters', () => {
    const answer = vi.fn(() => []);
    const { query, states } = run(answer);
    query.search('', rules);
    query.search('a', rules);
    expect(states).toEqual(['short', 'short']);
    expect(answer).not.toHaveBeenCalled();
    query.search('ab', rules);
    expect(states.at(-1)).toBe('empty');
  });

  test('brings more parts only when there are more and it is ready', () => {
    const { query } = run((_, page) => ({ records: [page], more: page < 1 }));
    query.more();
    query.search('ab', rules);
    query.more();
    query.more();
    expect(query.state.records).toEqual([0, 1]);
  });

  test('waits for a pause and reports loading', async () => {
    vi.useFakeTimers();
    const { query, states } = run(async () => ['x']);
    query.search('ab', { ...rules, delay: 100 });
    expect(states).toEqual(['loading']);
    await vi.advanceTimersByTimeAsync(100);
    expect(states).toEqual(['loading', 'loading', 'ready']);
    vi.useRealTimers();
  });

  test('never shows an outdated result in 1,000 searches answered out of order', async () => {
    const shown: boolean[] = [];
    const waiting: (() => void)[] = [];
    const query = createQuery(
      (text) => new Promise((resolve) => void waiting.push(() => resolve([text]))),
      (state) => {
        if (state.status === 'ready') shown.push(state.records[0] === state.text);
      },
      () => {},
    );
    const answerOne = async () => {
      // The newest one half of the time, so that some searches are seen.
      const at = Math.random() < 0.5 ? waiting.length - 1 : Math.random() * waiting.length;
      waiting.splice(Math.floor(at), 1)[0]?.();
      await null;
    };
    for (let at = 0; at < 1000; at++) {
      query.search(`search ${at}`, { ...rules, delay: 0 });
      if (Math.random() < 0.8) await answerOne();
    }
    while (waiting.length) await answerOne();
    expect(shown.length).toBeGreaterThan(100);
    expect(shown.every(Boolean)).toBe(true);
    expect(query.state.records).toEqual(['search 999']);
  });

  test('ignores a failure that no longer matters', async () => {
    let reject: (error: Error) => void = () => {};
    const { query, failed } = run(() => new Promise((_, no) => void (reject = no)));
    query.search('ab', rules);
    query.cancel();
    reject(new Error('late'));
    await Promise.resolve();
    expect(failed).not.toHaveBeenCalled();
  });
});

test('texts follow the language and can be replaced', () => {
  for (const locale of ['en-US', 'pt-BR', 'es-ES']) {
    const texts = lookupTexts(locale);
    for (const text of [
      texts.empty('a'),
      texts.empty(''),
      texts.short(2),
      texts.create('a'),
      texts.remove('a'),
      texts.added('a'),
      texts.removed('a'),
      texts.duplicate('a'),
      texts.refused('a'),
      texts.tooMany(1),
      texts.tooFew(1),
      texts.hidden(1),
    ]) {
      expect(text).toBeTruthy();
    }
  }
  expect(lookupTexts('pt', { clear: 'X' }).clear).toBe('X');
});
