import squadsData from '@/data/squads.json';
import { WEEKS, managers } from '@/utils/league';

/* Lineups from the official FPL site, refreshed by scripts/syncSquads.js. */

interface RawTeam { picks: number[][]; subs: number[][]; points: number; cost: number; bench: number; value: number; rank: number }
const data = squadsData as unknown as {
  players: Record<string, { name: string; club: string; pos: number }>;
  weeks: Record<string, { final: boolean; teams: Record<string, RawTeam> }>;
};

export interface Pick {
  id: number;
  name: string;
  club: string;
  pos: number;
  mult: number;
  role: 'C' | 'V' | null;
  /** Points before the captain multiplier. */
  points: number;
  cameOn: boolean;
}

export interface Squad {
  starters: Pick[];
  bench: Pick[];
  captain: Pick | null;
  benchPoints: number;
  value: number;
  rank: number;
}

export const isFinal = (week: number) => data.weeks[week]?.final ?? false;

export const getSquad = (managerId: number, week: number): Squad | null => {
  const team = data.weeks[week]?.teams[managerId];
  if (!team) return null;
  const picks: Pick[] = team.picks.map(([id, mult, role, points]) => ({
    id, mult, points,
    ...(data.players[id] ?? { name: '?', club: '', pos: 3 }),
    role: role === 1 ? 'C' : role === 2 ? 'V' : null,
    cameOn: team.subs.some(([on]) => on === id),
  }));
  return {
    starters: picks.slice(0, 11),
    bench: picks.slice(11),
    // The vice-captain takes the armband when the captain does not play.
    captain: picks.find((p) => p.mult > 1) ?? picks.find((p) => p.role === 'C') ?? null,
    benchPoints: team.bench,
    value: team.value / 10,
    rank: team.rank,
  };
};

export interface SquadSeason {
  id: number;
  captainPoints: number;
  benchPoints: number;
  bestCaptain: { name: string; points: number; week: number } | null;
  favourite: { name: string; times: number } | null;
}

export const squadSeason: SquadSeason[] = managers.map((m) => {
  let captainPoints = 0, benchPoints = 0;
  let bestCaptain: SquadSeason['bestCaptain'] = null;
  const times: Record<string, number> = {};
  for (let week = 1; week <= WEEKS; week++) {
    const s = getSquad(m.player.id, week);
    if (!s) continue;
    benchPoints += s.benchPoints;
    if (!s.captain) continue;
    const points = s.captain.points * Math.max(1, s.captain.mult);
    captainPoints += points;
    times[s.captain.name] = (times[s.captain.name] || 0) + 1;
    if (!bestCaptain || points > bestCaptain.points) bestCaptain = { name: s.captain.name, points, week };
  }
  const top = Object.entries(times).sort((a, b) => b[1] - a[1])[0];
  return { id: m.player.id, captainPoints, benchPoints, bestCaptain, favourite: top ? { name: top[0], times: top[1] } : null };
});

/** Players both managers own this week, and the ones only one of them has. */
export const compareSquads = (a: number, b: number, week: number) => {
  const A = getSquad(a, week), B = getSquad(b, week);
  if (!A || !B) return null;
  const all = (s: Squad) => [...s.starters, ...s.bench];
  const inA = new Set(all(A).map((p) => p.id)), inB = new Set(all(B).map((p) => p.id));
  return {
    shared: all(A).filter((p) => inB.has(p.id)),
    onlyA: all(A).filter((p) => !inB.has(p.id)),
    onlyB: all(B).filter((p) => !inA.has(p.id)),
  };
};
