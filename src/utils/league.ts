import playersData from '@/data/players.json';
import weeksData from '@/data/weeks.json';
import leagueData from '@/data/league.json';
import seasonsData from '@/data/seasons.json';
import { Player, WeeklyScore } from '@/types';

/*
 * League engine. Every number here is NET: gameweek points minus transfer hits,
 * so weekly winners and awards always agree with the overall table.
 */

export const SEASON_WEEKS = 38;
export const league: { name: string; season: string; chipDeadline: number; fplLeague?: number | null } = leagueData;
export const CHIP_DEADLINE = league.chipDeadline; // first-half chips expire after this gameweek
export const CHIPS = ['Wildcard', 'Bench Boost', 'Free Hit', 'Triple Captain'] as const;
export type Chip = (typeof CHIPS)[number];

/** Finished seasons, oldest first. Full data sits in src/data/archive. */
export interface PastSeason {
  file: string;
  name: string;
  season: string;
  weeks: number;
  table: { id: number; name: string; nameAr?: string; teamName?: string; points: number }[];
}
export const pastSeasons = seasonsData as unknown as PastSeason[];

export interface Entry {
  id: number;
  gross: number;
  cost: number;
  net: number;
  chip: Chip | null;
  rank: number;
}

export interface Manager {
  player: Player;
  /** One slot per gameweek; null when the manager did not play it. */
  entries: (Entry | null)[];
  cum: number[];
  ranks: number[];
  total: number;
  gap: number;
  avg: number;
  sd: number;
  best: number;
  worst: number;
  wins: number;
  spoons: number;
  hits: number;
  form: number;
  weeksOnTop: number;
}

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const rankOf = (value: number, all: number[]) => 1 + all.filter((v) => v > value).length;

const rawWeeks = weeksData as unknown as Record<string, WeeklyScore[]>;
export const WEEKS = Object.keys(rawWeeks).length;

/** weeks[0] is gameweek 1, sorted by net points. */
export const weeks: Entry[][] = Array.from({ length: WEEKS }, (_, i) => {
  const rows = (rawWeeks[`week${i + 1}`] || []).map((e) => {
    const cost = Math.abs(e.negatives || 0);
    const chip = CHIPS.find((c) => c === e.property) || null;
    return { id: e.playerId, gross: e.points, cost, net: e.points - cost, chip };
  });
  const nets = rows.map((r) => r.net);
  return rows.map((r) => ({ ...r, rank: rankOf(r.net, nets) })).sort((a, b) => b.net - a.net);
});

export const weekAvg = weeks.map((w) => mean(w.map((e) => e.net)));
/** Average as the official site shows points: before transfer hits. */
export const weekGrossAvg = weeks.map((w) => mean(w.map((e) => e.gross)));
export const winnersOf = (week: number) => weeks[week - 1].filter((e) => e.rank === 1);
export const losersOf = (week: number) => {
  const low = Math.min(...weeks[week - 1].map((e) => e.net));
  return weeks[week - 1].filter((e) => e.net === low);
};

const roster = playersData.players as Player[];
const cumulative = roster.map((p) => {
  let sum = 0;
  return weeks.map((w) => (sum += w.find((e) => e.id === p.id)?.net ?? 0));
});

/** All managers in current table order. */
export const managers: Manager[] = roster
  .map((player, pi) => {
    const entries = weeks.map((w) => w.find((e) => e.id === player.id) || null);
    const played = entries.filter((e): e is Entry => !!e);
    const nets = played.map((e) => e.net);
    const cum = cumulative[pi];
    const ranks = weeks.map((_, w) => rankOf(cum[w], cumulative.map((c) => c[w])));
    const total = cum[WEEKS - 1] ?? 0;
    const avg = mean(nets);
    return {
      player,
      entries,
      cum,
      ranks,
      total,
      gap: Math.max(...cumulative.map((c) => c[WEEKS - 1] ?? 0)) - total,
      avg,
      sd: Math.sqrt(mean(nets.map((n) => (n - avg) ** 2))),
      best: nets.length ? Math.max(...nets) : 0,
      worst: nets.length ? Math.min(...nets) : 0,
      wins: played.filter((e) => e.rank === 1).length,
      spoons: weeks.filter((_, w) => losersOf(w + 1).some((e) => e.id === player.id)).length,
      hits: played.reduce((s, e) => s + e.cost, 0),
      form: mean(nets.slice(-5)),
      weeksOnTop: ranks.filter((r) => r === 1).length,
    };
  })
  .sort((a, b) => b.total - a.total);

export const getManager = (id: number) => managers.find((m) => m.player.id === id);

/** Places gained (+) or lost (-) in the overall table during a gameweek. */
export const movement = (m: Manager, week = WEEKS) =>
  week < 2 ? 0 : m.ranks[week - 2] - m.ranks[week - 1];

export const headToHead = (a: Manager, b: Manager) => {
  let winA = 0, winB = 0, draws = 0;
  a.entries.forEach((ea, i) => {
    const eb = b.entries[i];
    if (!ea || !eb) return;
    if (ea.net > eb.net) winA++;
    else if (ea.net < eb.net) winB++;
    else draws++;
  });
  return { winA, winB, draws };
};

/** First- or second-half chips a manager still holds for the current half. */
export const currentHalf = WEEKS < CHIP_DEADLINE ? 1 : 2;
export const chipsLeft = (m: Manager): Chip[] => {
  const used = m.entries
    .filter((_, i) => (currentHalf === 1 ? i < CHIP_DEADLINE : i >= CHIP_DEADLINE))
    .map((e) => e?.chip);
  return CHIPS.filter((c) => !used.includes(c));
};

export interface ChipPlay { id: number; week: number; chip: Chip; net: number; gain: number }
/** Every chip played, scored against that gameweek's league average. */
export const chipPlays: ChipPlay[] = weeks
  .flatMap((w, i) =>
    w.filter((e) => e.chip).map((e) => ({
      id: e.id, week: i + 1, chip: e.chip as Chip, net: e.net, gain: e.net - weekAvg[i],
    }))
  )
  .sort((a, b) => b.gain - a.gain);

/** Four-gameweek mini seasons, each with its own champion. */
export const stages = Array.from({ length: Math.ceil(WEEKS / 4) }, (_, s) => {
  const from = s * 4 + 1;
  const to = Math.min(from + 3, SEASON_WEEKS);
  const table = managers
    .map((m) => ({
      m,
      points: m.entries.slice(from - 1, to).reduce((sum, e) => sum + (e?.net ?? 0), 0),
    }))
    .sort((a, b) => b.points - a.points);
  return { from, to, done: WEEKS >= to, table };
});

/*
 * Title odds: play the remaining gameweeks 4000 times. Each simulated score is one of
 * the manager's own past results relative to the league average, with their long-run
 * edge halved because 16-odd weeks overstate real differences. Seeded, so the server
 * and every phone show the same numbers.
 */
export const odds: Record<number, { title: number; last: number }> = (() => {
  let seed = 2027 + WEEKS;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const RUNS = 4000;
  const left = Math.max(0, SEASON_WEEKS - WEEKS);
  const pools = managers.map((m) => {
    const rel = m.entries.flatMap((e, i) => (e ? [e.net - weekAvg[i]] : []));
    const edge = mean(rel);
    return rel.map((r) => r - edge / 2);
  });
  const title = managers.map(() => 0);
  const last = managers.map(() => 0);
  for (let r = 0; r < RUNS; r++) {
    const finals = managers.map((m, i) => {
      let s = m.total;
      if (pools[i].length) for (let k = 0; k < left; k++) s += pools[i][Math.floor(rand() * pools[i].length)];
      return s;
    });
    title[finals.indexOf(Math.max(...finals))]++;
    last[finals.indexOf(Math.min(...finals))]++;
  }
  return Object.fromEntries(
    managers.map((m, i) => [m.player.id, { title: (title[i] / RUNS) * 100, last: (last[i] / RUNS) * 100 }])
  );
})();

/** Odds as text: never claims 0% or 100% unless the season is over. */
export const pct = (v: number) =>
  WEEKS >= SEASON_WEEKS ? `${Math.round(v)}%` : v < 1 ? '<1%' : v > 99 ? '>99%' : `${Math.round(v)}%`;

/** Arabic counted noun: 1, 2, 3-10 and 11+ all take different forms. */
export const countAr = (n: number, one: string, two: string, few: string, many: string) => {
  if (n === 1) return one;
  if (n === 2) return two;
  const r = n % 100;
  return `${n} ${r >= 3 && r <= 10 ? few : many}`;
};
/** "By" is written differently before a digit and before a word. */
export const byAr = (text: string) => (/^\d/.test(text) ? `بـ${text}` : `ب${text}`);
export const pointsAr = (n: number) => countAr(n, 'نقطة واحدة', 'نقطتين', 'نقاط', 'نقطة');
export const weeksAr = (n: number) => countAr(n, 'جولة واحدة', 'جولتين', 'جولات', 'جولة');
export const managersAr = (n: number) => countAr(n, 'لاعب واحد', 'لاعبين اثنين', 'لاعبين', 'لاعباً');
export const pointsEn = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;
export const weeksEn = (n: number) => `${n} ${n === 1 ? 'gameweek' : 'gameweeks'}`;
