// The clock of a zone, with the rules of the date inputs. Asking the browser about a zone is slow, and a
// week may have hundreds of appointments, so each answer is kept.
import { offsetAt } from '../core/zone';

const DAY = 86_400_000;
/** Clocks change at whole quarters of an hour. */
const QUARTER = 900_000;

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

  return {
    wall,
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
