import { WEEKS, managers } from '@/utils/league';

/*
 * League cup. The table after SEED_WEEK decides who skips the first round; everyone else is
 * drawn at random. Each tie adds up the points of its gameweeks. Works for any league size up to 32.
 */

export const SEED_WEEK = 19;
/** Gameweeks of each round, final last. Smaller leagues use only the last rounds. */
const SCHEDULE = [[20], [21], [22, 23], [28, 29], [35, 36]];
const ROUNDS = Math.max(1, Math.ceil(Math.log2(managers.length)));
export const cupWeeks = SCHEDULE.slice(-ROUNDS);

export interface Side { id: number; scores: (number | null)[]; total: number }
export interface Tie { a: Side | null; b: Side | null; bye: boolean; weeks: number[]; winner: number | null }
export interface Cup { rounds: Tie[][]; /** Managers in the order they come out of the hat. */ drawn: number[]; champion: number | null }

const byId = (id: number) => managers.find((m) => m.player.id === id)!;
const side = (id: number, weeks: number[]): Side => {
  const scores = weeks.map((w) => (w <= WEEKS ? byId(id).entries[w - 1]?.net ?? 0 : null));
  return { id, scores, total: scores.reduce((s: number, v) => s + (v ?? 0), 0) };
};

/** Match order that keeps the managers with a bye as far apart as possible. */
const spreadOut = (count: number): number[] => (count <= 1 ? [0] : spreadOut(count / 2).flatMap((i) => [i * 2]).concat(spreadOut(count / 2).map((i) => i * 2 + 1)));

export function buildCup(seeds: number[], random: () => number): Cup {
  const size = 2 ** ROUNDS;
  const byes = size - seeds.length;
  const hat = seeds.slice(byes);
  for (let i = hat.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [hat[i], hat[j]] = [hat[j], hat[i]];
  }

  const winnerOf = (a: Side, b: Side): number => {
    const best = (s: Side) => Math.max(...s.scores.map((v) => v ?? 0));
    // Level on points: best single gameweek, then the higher place in the table.
    return b.total - a.total || best(b) - best(a) || seeds.indexOf(a.id) - seeds.indexOf(b.id);
  };
  const play = (a: number | null, b: number | null, weeks: number[]): Tie => {
    const A = a === null ? null : side(a, weeks), B = b === null ? null : side(b, weeks);
    const done = weeks[weeks.length - 1] <= WEEKS;
    return { a: A, b: B, bye: false, weeks, winner: A && B && done ? (winnerOf(A, B) < 0 ? A.id : B.id) : null };
  };

  const withBye = spreadOut(size / 2).slice(0, byes);
  let next = 0;
  const rounds: Tie[][] = [Array.from({ length: size / 2 }, (_, i) => {
    const seed = withBye.indexOf(i);
    if (seed >= 0) return { a: { id: seeds[seed], scores: [], total: 0 }, b: null, bye: true, weeks: cupWeeks[0], winner: seeds[seed] };
    return play(hat[next++], hat[next++], cupWeeks[0]);
  })];
  for (let r = 1; r < ROUNDS; r++) {
    const last = rounds[r - 1];
    rounds.push(Array.from({ length: last.length / 2 }, (_, i) => play(last[i * 2].winner, last[i * 2 + 1].winner, cupWeeks[r])));
  }
  return { rounds, drawn: hat, champion: rounds[ROUNDS - 1][0].winner };
}

const tableAfter = (week: number) => [...managers].sort((a, b) => (b.cum[week - 1] ?? 0) - (a.cum[week - 1] ?? 0)).map((m) => m.player.id);

/** Table the draw would use today. */
export const seedsNow = tableAfter(Math.min(WEEKS, SEED_WEEK));

/** The real cup. Its random seed is the points table after SEED_WEEK, so nobody can know or change the draw. */
export const cup: Cup | null = WEEKS < SEED_WEEK ? null : (() => {
  let state = managers.map((m) => m).sort((a, b) => a.player.id - b.player.id).reduce((h, m) => (Math.imul(h, 31) + m.cum[SEED_WEEK - 1]) | 0, 7);
  return buildCup(tableAfter(SEED_WEEK), () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
})();
