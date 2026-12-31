// The clock of a zone, with the rules of the date inputs. Asking the browser about a zone is slow, and a
// week may have hundreds of appointments, so each answer is kept.
import { offsetAt } from '../core/zone';

const DAY = 86_400_000;
/** Clocks change at whole quarters of an hour. */
const QUARTER = 900_000;
/** Longer than any clock goes back. */
const REACH = 3 * 3_600_000;

export function createClock(zone: string) {
  const offsets = new Map<number, number>();

  function offset(moment: number): number {
    const quarter = Math.floor(moment / QUARTER);
    let known = offsets.get(quarter);
    if (known === undefined) {
      offsets.set(quarter, (known = offsetAt(quarter * QUARTER, zone) * 60_000));
    }
    return known;
  }

  /** What the clock shows, as the milliseconds of that reading in UTC. */
  const wall = (moment: number): number => moment + offset(moment);

  /**
   * The first and last readings shown from `start` to `end`. A clock that goes back shows some twice, so
   * they may not be the ones at the two ends.
   */
  function span(start: number, end: number) {
    let from = wall(start);
    let to = wall(end);
    for (let at = start; at < end;) {
      from = Math.min(from, wall(at));
      at = Math.min(end, (Math.floor(at / QUARTER) + 1) * QUARTER);
      // The reading reached just before a change.
      to = Math.max(to, at + offset(at - 1));
      // Only a change near one of the ends can reach beyond them.
      if (at - start >= REACH) at = Math.max(at, end - REACH);
    }
    return { from, to };
  }

  return {
    wall,
    span,
    /** The moment of a reading of the clock, or `null` when a clock change skips it. */
    moment(reading: number, second?: boolean): number | null {
      const day = Math.floor(reading / DAY) * DAY;
      const before = offset(day - DAY);
      const after = offset(day + 2 * DAY);
      if (before === after) return reading - before;
      const found = [reading - before, reading - after]
        .filter((moment) => wall(moment) === reading)
        .sort((a, b) => a - b);
      if (!found.length) return null;
      return found[second ? found.length - 1 : 0];
    },
  };
}

export type Clock = ReturnType<typeof createClock>;
