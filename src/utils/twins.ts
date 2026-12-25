import { Manager, WEEKS, managers } from '@/utils/league';
import { Pick, compareSquads, getSquad } from '@/utils/squads';

/* Who builds the same team as whom, and who signs players right after someone else did. */

export const SQUAD_SIZE = 15;
/** A signing counts as copied when another manager signed the same player up to this many gameweeks earlier. */
export const COPY_WINDOW = 3;

export interface Likeness { id: number; /** Average players in common per gameweek. */ avg: number; /** Players in common in the last gameweek. */ now: number | null }

/** Every other manager, most alike first. */
export const likenessOf = (id: number): Likeness[] =>
  managers
    .filter((m) => m.player.id !== id)
    .map((m) => {
      const shared = Array.from({ length: WEEKS }, (_, i) => compareSquads(id, m.player.id, i + 1)?.shared.length ?? null);
      const known = shared.filter((n): n is number => n !== null);
      return { id: m.player.id, avg: known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0, now: shared[WEEKS - 1] ?? null };
    })
    .sort((a, b) => b.avg - a.avg || (b.now ?? 0) - (a.now ?? 0));

/** Every pair once, most alike first. */
export const pairs = managers
  .flatMap((m) => likenessOf(m.player.id).filter((l) => l.id > m.player.id).map((l) => ({ a: m.player.id, b: l.id, avg: l.avg, now: l.now })))
  .sort((a, b) => b.avg - a.avg);

export interface Signing { week: number; player: Pick }
/** Players brought in for keeps. Free Hit squads are borrowed, so they are skipped. */
const signingsOf = (m: Manager): Signing[] => {
  const list: Signing[] = [];
  let owned: Set<number> | null = null;
  const everOwned = new Set<number>();
  for (let week = 1; week <= WEEKS; week++) {
    const squad = getSquad(m.player.id, week);
    if (!squad || m.entries[week - 1]?.chip === 'Free Hit') continue;
    const picks = [...squad.starters, ...squad.bench];
    // Buying back a former player is an original idea, not a copy.
    if (owned) picks.filter((p) => !owned!.has(p.id) && !everOwned.has(p.id)).forEach((player) => list.push({ week, player }));
    owned = new Set(picks.map((p) => p.id));
    picks.forEach((p) => everOwned.add(p.id));
  }
  return list;
};
export const signings: Record<number, Signing[]> = Object.fromEntries(managers.map((m) => [m.player.id, signingsOf(m)]));

export interface Copy { id: number; from: number; week: number; after: number; name: string; points: number }
/** One entry for every manager who had signed the player shortly before, newest first. */
export const copies: Copy[] = managers
  .flatMap((m) => signings[m.player.id].flatMap(({ week, player }) =>
    managers.flatMap((o) => {
      if (o === m) return [];
      const first = signings[o.player.id].find((s) => s.player.id === player.id && s.week < week && week - s.week <= COPY_WINDOW);
      return first ? [{ id: m.player.id, from: o.player.id, week, after: week - first.week, name: player.name, points: player.points }] : [];
    })))
  .sort((a, b) => b.week - a.week || a.after - b.after || b.points - a.points);

export interface CopyRecord {
  id: number;
  signed: number;
  /** Signings somebody else had made first. */
  copied: number;
  /** Times others followed one of these signings. */
  followed: number;
  /** The manager followed most. */
  source: { id: number; times: number } | null;
}
/** Biggest copycat first. */
export const copyTable: CopyRecord[] = managers
  .map((m) => {
    const id = m.player.id;
    const mine = copies.filter((c) => c.id === id);
    const times = managers.map((o) => ({ id: o.player.id, times: mine.filter((c) => c.from === o.player.id).length })).sort((a, b) => b.times - a.times);
    return {
      id,
      signed: signings[id].length,
      copied: new Set(mine.map((c) => `${c.week}-${c.name}`)).size,
      followed: copies.filter((c) => c.from === id).length,
      source: times[0]?.times ? times[0] : null,
    };
  })
  .sort((a, b) => b.copied / (b.signed || 1) - a.copied / (a.signed || 1) || b.copied - a.copied);
