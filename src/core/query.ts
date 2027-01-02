// One search at a time: it waits for a pause, cancels the previous one and ignores late answers.
import type { LookupRecord, SearchResult } from './lookup';

export type QueryStatus = 'idle' | 'short' | 'loading' | 'ready' | 'empty' | 'failed';

export interface QueryState {
  text: string;
  records: LookupRecord[];
  more: boolean;
  status: QueryStatus;
}

export interface QueryRules {
  delay: number;
  /** Characters needed to search. */
  min: number;
  /** Whether an empty text brings the first records. */
  initial: boolean;
}

export function createQuery(
  run: (text: string, page: number, signal: AbortSignal) => SearchResult | Promise<SearchResult>,
  changed: (state: QueryState) => void,
  failed: (error: unknown) => void,
) {
  const state: QueryState = { text: '', records: [], more: false, status: 'idle' };
  let turn = 0;
  let page = 0;
  // How many records are loaded again before anything is shown.
  let keep = 0;
  let controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function cancel(): void {
    clearTimeout(timer);
    controller?.abort();
    controller = undefined;
    turn++;
  }

  function load(next: number): void {
    cancel();
    const mine = turn;
    page = next;
    controller = new AbortController();
    const done = (result: SearchResult) => {
      if (mine !== turn) return;
      const records = Array.isArray(result) ? result : result.records;
      state.records = next ? state.records.concat(records) : records;
      // An empty part is the end, or a server that always says there is more is asked in a loop.
      state.more = !!records.length && !Array.isArray(result) && !!result.more;
      if (state.more && state.records.length < keep) return load(page + 1);
      state.status = state.records.length ? 'ready' : 'empty';
      changed(state);
    };
    const fail = (error: unknown) => {
      if (mine !== turn) return;
      state.status = 'failed';
      failed(error);
      changed(state);
    };
    try {
      const result = run(state.text, next, controller.signal);
      // A list of the application answers at once.
      if (!('then' in result)) return done(result);
      state.status = 'loading';
      changed(state);
      result.then(done, fail);
    } catch (error) {
      fail(error);
    }
  }

  return {
    state,
    cancel,
    search(text: string, rules: QueryRules, loaded = 0): void {
      cancel();
      keep = loaded;
      state.text = text;
      state.records = [];
      state.more = false;
      const short = text ? text.length < rules.min : !rules.initial;
      if (short) state.status = 'short';
      else if (!rules.delay || !text || keep) return load(0);
      else {
        state.status = 'loading';
        timer = setTimeout(() => load(0), rules.delay);
      }
      changed(state);
    },
    more(): void {
      if (state.more && state.status === 'ready') load(page + 1);
    },
    /** Repeats what failed, with the same text. */
    retry(): void {
      load(page);
    },
  };
}
