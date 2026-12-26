import squadsData from '@/data/squads.json';
import scoresData from '@/data/scores.json';
import { WEEKS, managers } from '@/utils/league';
import { Pick, getSquad } from '@/utils/squads';

/*
 * The lazy twin: play until a chosen gameweek, then fall asleep. From there on the squad is left
 * alone: no transfers, no chips, the same captain, and the official automatic substitutions.
 * Everything up to and including the chosen gameweek is the manager's own score.
 */

type Stat = [points: number, minutes: number];
const scores = scoresData as unknown as Record<string, Record<string, Stat>>;
const teams = squadsData as unknown as { weeks: Record<string, { teams: Record<string, { subs: number[][] }> }> };

const MIN: Record<number, number> = { 1: 1, 2: 3, 3: 2, 4: 1 };
export interface Slot { id: number; pos: number; role: 'C' | 'V' | null }

/** How many times each of the fifteen counts in a week: 0, 1 or 2. */
export const multipliers = (squad: Slot[], minutes: (id: number) => number): number[] => {
  const played = squad.map((p) => minutes(p.id) > 0);
  const on = squad.map((_, i) => i < 11);
  squad.forEach((out, i) => {
    if (i >= 11 || played[i]) return;
    const sub = squad.findIndex((b, j) => {
      if (j < 11 || on[j] || !played[j] || (b.pos === 1) !== (out.pos === 1)) return false;
      const left = squad.filter((p, k) => on[k] && k !== i && p.pos === out.pos).length;
      return b.pos === out.pos || left >= MIN[out.pos];
    });
    if (sub > 0) { on[i] = false; on[sub] = true; }
  });
  const captain = squad.findIndex((p) => p.role === 'C'), vice = squad.findIndex((p) => p.role === 'V');
  const armband = played[captain] ? captain : played[vice] && on[vice] ? vice : -1;
  return squad.map((_, i) => (on[i] ? (i === armband ? 2 : 1) : 0));
};

export interface Lazy {
  id: number;
  /** Last gameweek played awake: the chosen one, or the manager's first when that came later. */
  from: number;
  /** The gameweek the squad comes from: earlier than `from` when that was a Free Hit. */
  squadWeek: number;
  /** The squad in its original order; points are what each player gave the lazy team while asleep. */
  squad: Pick[];
  /** Season totals. */
  real: number;
  lazy: number;
  /** Real minus lazy: what the work since then was worth. */
  gain: number;
  /** The gain after every gameweek slept through. */
  path: { week: number; gain: number }[];
  /** Gameweeks in which the lazy team scored more. */
  beaten: number;
  /** How many of the fifteen are still in the squad. */
  kept: number;
}

/** The squad a manager is left with after a gameweek; a Free Hit squad is handed back. */
const squadAfter = (id: number, week: number): { picks: Pick[]; week: number } | null => {
  const entries = managers.find((m) => m.player.id === id)!.entries;
  for (let w = week; w > 0; w--) {
    const s = entries[w - 1]?.chip === 'Free Hit' ? null : getSquad(id, w);
    if (!s) continue;
    // Automatic substitutions have moved players around; put them back where the manager had them.
    const picks = [...s.starters, ...s.bench];
    [...teams.weeks[w].teams[id].subs].reverse().forEach(([on, off]) => {
      const a = picks.findIndex((p) => p.id === on), b = picks.findIndex((p) => p.id === off);
      [picks[a], picks[b]] = [picks[b], picks[a]];
    });
    return { picks, week: w };
  }
  return null;
};

const sleep = (id: number, week: number): Lazy | null => {
  const m = managers.find((x) => x.player.id === id)!;
  const first = m.entries.findIndex((e) => e) + 1;
  if (!first) return null;
  const from = Math.max(week, first);
  const start = squadAfter(id, from);
  if (!start) return null;
  const given = start.picks.map(() => 0);
  let gain = 0, beaten = 0;
  const path: Lazy['path'] = [];
  for (let w = from + 1; w <= WEEKS; w++) {
    const stats = scores[w];
    if (!stats) continue;
    let asleep = 0;
    multipliers(start.picks, (p) => stats[p]?.[1] ?? 0).forEach((mult, i) => {
      const points = mult * (stats[start.picks[i].id]?.[0] ?? 0);
      given[i] += points;
      asleep += points;
    });
    const awake = m.entries[w - 1]?.net ?? 0;
    gain += awake - asleep;
    if (asleep > awake) beaten++;
    path.push({ week: w, gain });
  }
  if (!path.length) return null;
  const owned = new Set(squadAfter(id, WEEKS)?.picks.map((p) => p.id));
  return {
    id, from, squadWeek: start.week, real: m.total, lazy: m.total - gain, gain, path, beaten,
    squad: start.picks.map((p, i) => ({ ...p, points: given[i], mult: i < 11 ? 1 : 0, cameOn: false })),
    kept: start.picks.filter((p) => owned.has(p.id)).length,
  };
};

export interface Night {
  lazies: Lazy[];
  /** Most hurt by their own work first. */
  byGain: Lazy[];
  /** Real managers and lazy teams in one table. */
  mixed: { id: number; asleep: boolean; points: number }[];
  /** The headline: a sleeper who would have passed managers really ahead of them, or else one who is ahead of real managers. */
  upset: { id: number; lazy: number; victims: number[]; climbed: boolean } | null;
}

/** Gameweeks one can fall asleep after: all but the latest. */
export const NIGHTS = Math.max(0, WEEKS - 1);

const nights = new Map<number, Night>();
/** Everyone falls asleep after the given gameweek. */
export const nightOf = (week: number): Night => {
  const known = nights.get(week);
  if (known) return known;
  const lazies = managers.flatMap((m) => sleep(m.player.id, week) ?? []);
  const upsets = lazies
    .map((l) => {
      const behind = lazies.filter((o) => o.id !== l.id && o.real < l.lazy);
      const passed = behind.filter((o) => o.real >= l.real);
      const climbed = passed.length > 0;
      return { id: l.id, lazy: l.lazy, climbed, victims: (climbed ? passed : behind).map((o) => o.id) };
    })
    .sort((a, b) => Number(b.climbed) - Number(a.climbed) || b.victims.length - a.victims.length || b.lazy - a.lazy);
  const night: Night = {
    lazies,
    byGain: [...lazies].sort((a, b) => a.gain - b.gain),
    mixed: [
      ...lazies.map((l) => ({ id: l.id, asleep: false, points: l.real })),
      ...lazies.map((l) => ({ id: l.id, asleep: true, points: l.lazy })),
    ].sort((a, b) => b.points - a.points || Number(a.asleep) - Number(b.asleep)),
    upset: upsets[0]?.victims.length ? upsets[0] : null,
  };
  nights.set(week, night);
  return night;
};

/** The gameweek after which sleeping would have paid best, for one manager. */
export const bestNight = (id: number) =>
  Array.from({ length: NIGHTS }, (_, i) => nightOf(i + 1).lazies.find((l) => l.id === id))
    .filter((l): l is Lazy => !!l)
    .reduce<Lazy | null>((a, b) => (!a || b.gain < a.gain ? b : a), null);
