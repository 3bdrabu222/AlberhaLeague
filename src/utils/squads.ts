import squadsData from '@/data/squads.json';
import { WEEKS, managers } from '@/utils/league';

/* Lineups from the official FPL site, refreshed by scripts/syncSquads.js. */

interface RawTeam { picks: number[][]; subs: number[][]; points: number; cost: number; bench: number; value: number; rank: number }
const data = squadsData as unknown as {
  players: Record<string, { name: string; club: string; pos: number }>;
  weeks: Record<string, { final: boolean; teams: Record<string, RawTeam>; sold?: Record<string, number> }>;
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

/** What a player scored that week, if anyone in the league owned or had just sold him. */
const pointsOf = (id: number, week: number): number | null => {
  for (const team of Object.values(data.weeks[week]?.teams ?? {})) {
    const pick = team.picks.find((p) => p[0] === id);
    if (pick) return pick[3];
  }
  return data.weeks[week]?.sold?.[id] ?? null;
};

export interface Moved { name: string; pos: number; points: number }
/** Permanent transfers made for each gameweek. Free Hit squads are borrowed, so they are skipped. */
export const transfersOf = (m: (typeof managers)[number]) => {
  const list: { week: number; cost: number; signed: Moved[]; sold: Moved[] }[] = [];
  let owned: Pick[] | null = null;
  for (let week = 1; week <= WEEKS; week++) {
    const squad = getSquad(m.player.id, week);
    if (!squad || m.entries[week - 1]?.chip === 'Free Hit') continue;
    const picks = [...squad.starters, ...squad.bench];
    if (owned) {
      const signed = picks.filter((p) => !owned!.some((o) => o.id === p.id));
      const sold = owned.filter((o) => !picks.some((p) => p.id === o.id)).map((o) => ({ name: o.name, pos: o.pos, points: pointsOf(o.id, week) }));
      // Without every sold player's points the comparison would be unfair.
      if (signed.length && sold.every((o) => o.points !== null)) list.push({ week, cost: m.entries[week - 1]?.cost ?? 0, signed, sold: sold as Moved[] });
    }
    owned = picks;
  }
  return list;
};

/** The player who gave a manager the most points, captaincy included. */
export const starOf = (managerId: number) => {
  const totals: Record<number, { name: string; points: number; weeks: number }> = {};
  for (let week = 1; week <= WEEKS; week++) {
    getSquad(managerId, week)?.starters.concat(getSquad(managerId, week)!.bench).forEach((p) => {
      if (!p.mult) return;
      const t = (totals[p.id] ??= { name: p.name, points: 0, weeks: 0 });
      t.points += p.points * p.mult;
      t.weeks++;
    });
  }
  return Object.values(totals).sort((a, b) => b.points - a.points)[0] ?? null;
};

/** The player who earned a manager the most in weeks when nobody else in the league had him. */
export const secretOf = (managerId: number) => {
  const totals: Record<number, { name: string; points: number; weeks: number }> = {};
  for (let week = 1; week <= WEEKS; week++) {
    const squad = getSquad(managerId, week);
    if (!squad) continue;
    const others = new Set(Object.entries(data.weeks[week].teams).flatMap(([id, t]) => (Number(id) === managerId ? [] : t.picks.map((p) => p[0]))));
    [...squad.starters, ...squad.bench].forEach((p) => {
      if (!p.mult || others.has(p.id)) return;
      const t = (totals[p.id] ??= { name: p.name, points: 0, weeks: 0 });
      t.points += p.points * p.mult;
      t.weeks++;
    });
  }
  const top = Object.values(totals).sort((a, b) => b.points - a.points)[0];
  return top && top.points > 0 ? top : null;
};
