import { WEEKS, losersOf, managers, winnersOf } from '@/utils/league';

export interface Call { win: number; last: number }
/** calls[week][managerId] */
export type Calls = Record<string, Record<string, Call>>;
export interface PredictData {
  enabled: boolean;
  week: number;
  deadline: string | null;
  closed: boolean;
  /** Managers who have chosen a PIN. */
  known: number[];
  /** Managers who have called the coming gameweek. What they called stays secret until the deadline. */
  made: number[];
  calls: Calls;
}

export const WIN_POINTS = 3;
export const LAST_POINTS = 2;

export const scoreCall = (week: number, call: Call) => {
  const win = winnersOf(week).some((e) => e.id === call.win), last = losersOf(week).some((e) => e.id === call.last);
  return { win, last, points: (win ? WIN_POINTS : 0) + (last ? LAST_POINTS : 0) };
};

/** Everyone who has made at least one call on a finished gameweek, best first. */
export const standings = (calls: Calls) =>
  managers
    .map((m) => {
      const scored = Object.entries(calls).filter(([w, c]) => Number(w) <= WEEKS && c[m.player.id]).map(([w, c]) => scoreCall(Number(w), c[m.player.id]));
      return { m, calls: scored.length, wins: scored.filter((s) => s.win).length, lasts: scored.filter((s) => s.last).length, points: scored.reduce((s, c) => s + c.points, 0) };
    })
    .filter((r) => r.calls > 0)
    .sort((a, b) => b.points - a.points || a.calls - b.calls);
