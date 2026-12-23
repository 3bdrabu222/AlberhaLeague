/* Squad decisions for the private scout page, worked out from expected points (xP). */

export interface Game { opp: string; home: boolean; attack: number; defence: number }
export interface Team { short: string; name: string; games: Game[][] }
export interface ScoutPlayer {
  id: number; name: string; team: number; pos: number; price: number;
  status: string; news: string; chance: number;
  /** Expected points for each coming gameweek. */
  xp: number[];
  parts: Record<string, number>;
  cleanChance: number; form: number; total: number; minutes: number; last: number[];
  xg: number; xa: number; starts: number; owned: number; owners: number[]; pens: boolean;
  /** Progress to a price change: 100 rises, -100 falls. */
  move: number;
}
export interface Squad { picks: number[]; sell: Record<string, number>; bank: number; free: number; chips: { name: string; half: number }[] }
export interface ScoutData {
  state: 'ready';
  updated: string; deadline: string; weeks: number[]; teams: Record<string, Team>;
  players: ScoutPlayer[]; squads: Record<string, Squad>; chipDeadline: number;
  test: { weeks: number; summary: Record<'model' | 'average' | 'form', { captain: number; top10: number; top30: number }> } | null;
}

const MIN = [0, 1, 3, 2, 1];
const HIT = 4;

export const sumXp = (p: ScoutPlayer, weeks: number) => p.xp.slice(0, weeks).reduce((s, v) => s + v, 0);

/** Best legal eleven for one gameweek; captain and vice are the two highest. */
export function lineup(squad: ScoutPlayer[], week = 0) {
  const by = [...squad].sort((a, b) => b.xp[week] - a.xp[week]);
  const xi: ScoutPlayer[] = [];
  [1, 2, 3, 4].forEach((pos) => xi.push(...by.filter((p) => p.pos === pos).slice(0, MIN[pos])));
  xi.push(...by.filter((p) => p.pos !== 1 && !xi.includes(p)).slice(0, 11 - xi.length));
  const order = [...xi].sort((a, b) => b.xp[week] - a.xp[week]);
  const rest = by.filter((p) => !xi.includes(p));
  return {
    xi,
    bench: [...rest.filter((p) => p.pos === 1), ...rest.filter((p) => p.pos !== 1)],
    captain: order[0],
    vice: order[1],
    total: xi.reduce((s, p) => s + p.xp[week], 0) + (order[0]?.xp[week] ?? 0),
  };
}

const value = (squad: ScoutPlayer[], weeks: number) => {
  let total = 0;
  for (let w = 0; w < weeks; w++) total += lineup(squad, w).total;
  return total;
};

export interface Move { out: ScoutPlayer[]; in: ScoutPlayer[]; gain: number; hit: number; net: number; left: number }

/** Best single and double transfers over the coming gameweeks, after any points hit. */
export function transfers(squad: ScoutPlayer[], info: Squad, all: ScoutPlayer[], weeks: number, free: number) {
  const base = value(squad, weeks);
  const mine = new Set(squad.map((p) => p.id));
  const score = new Map(all.map((p) => [p.id, sumXp(p, weeks)]));
  const market = [...all].filter((p) => !mine.has(p.id) && score.get(p.id)! > 0).sort((a, b) => score.get(b.id)! - score.get(a.id)!);
  const sell = (p: ScoutPlayer) => info.sell[p.id] ?? p.price;
  const legal = (team: ScoutPlayer[]) => {
    const count: Record<number, number> = {};
    return team.every((p) => (count[p.team] = (count[p.team] || 0) + 1) <= 3);
  };
  const make = (out: ScoutPlayer[], into: ScoutPlayer[]): Move | null => {
    const left = info.bank + out.reduce((s, p) => s + sell(p), 0) - into.reduce((s, p) => s + p.price, 0);
    if (left < 0) return null;
    const next = [...squad.filter((p) => !out.includes(p)), ...into];
    if (!legal(next)) return null;
    const gain = value(next, weeks) - base;
    const hit = Math.max(0, into.length - free) * HIT;
    return { out, in: into, gain, hit, net: gain - hit, left };
  };
  const byNet = (a: Move, b: Move) => b.net - a.net;

  const singles = squad
    .flatMap((o) => market.filter((p) => p.pos === o.pos && p.price <= sell(o) + info.bank).slice(0, 12).map((p) => make([o], [p])))
    .filter((m): m is Move => !!m && m.gain > 0.05)
    .sort(byNet);

  // Pairs: sell from the ten weakest, buy from the best at a spread of prices so one can fund the other.
  const pool = [1, 2, 3, 4].map((pos) => {
    const list = market.filter((p) => p.pos === pos);
    const cheap = [45, 50, 55, 60, 70].flatMap((max) => list.filter((p) => p.price <= max).slice(0, 2));
    return Array.from(new Set([...list.slice(0, 7), ...cheap]));
  });
  const weakest = [...squad].sort((a, b) => score.get(a.id)! - score.get(b.id)!).slice(0, 10);
  const doubles: Move[] = [];
  weakest.forEach((a, i) => weakest.slice(i + 1).forEach((b) => {
    pool[a.pos - 1].forEach((x, xi) => pool[b.pos - 1].forEach((y, yi) => {
      if (x === y || (a.pos === b.pos && yi < xi)) return;
      const move = make([a, b], [x, y]);
      if (move && move.gain > 0.05) doubles.push(move);
    }));
  }));
  doubles.sort(byNet);

  // Show different ideas, not the same signing for five different players.
  const varied = (list: Move[], limit: number, repeat: number) => {
    const seen: Record<string, number> = {};
    return list.filter((m) => {
      const key = m.in.map((p) => p.id).sort().join('-');
      const outs = `o${m.out.map((p) => p.id).sort().join('-')}`;
      if (seen[key] || (seen[outs] || 0) >= repeat) return false;
      seen[key] = 1;
      seen[outs] = (seen[outs] || 0) + 1;
      return true;
    }).slice(0, limit);
  };
  return { singles: varied(singles, 6, 2), doubles: varied(doubles, 3, 1) };
}

/** A gain smaller than this is within the noise of the forecast, so keeping the transfer is wiser. */
export const worthIt = (weeks: number) => 0.8 + 0.4 * weeks;

// --- Trying out transfers

export type Swap = [out: number, into: number];
const FULL_CLUB = 3;

/** The squad after the swaps. Swaps that no longer fit (already made, or player gone) are ignored. */
export function applySwaps(squad: ScoutPlayer[], swaps: Swap[], byId: Map<number, ScoutPlayer>) {
  const team = [...squad];
  swaps.forEach(([out, into]) => {
    const at = team.findIndex((p) => p.id === out);
    const p = byId.get(into);
    if (at >= 0 && p && p.pos === team[at].pos && !team.includes(p)) team[at] = p;
  });
  return team;
}

/** The transfers that turn one squad into another, so selling and buying back costs nothing. */
export function swapsBetween(before: ScoutPlayer[], after: ScoutPlayer[]): Swap[] {
  return [1, 2, 3, 4].flatMap((pos) => {
    const out = before.filter((p) => p.pos === pos && !after.includes(p));
    const into = after.filter((p) => p.pos === pos && !before.includes(p));
    return out.map((p, i): Swap => [p.id, into[i].id]);
  });
}

/** A player you already own costs his selling price; anyone else costs his market price. */
export const costOf = (info: Squad, p: ScoutPlayer) => info.sell[p.id] ?? p.price;
const costs = (info: Squad, team: ScoutPlayer[]) => team.reduce((s, p) => s + costOf(info, p), 0);
export const bankAfter = (info: Squad, before: ScoutPlayer[], after: ScoutPlayer[]) => info.bank + costs(info, before) - costs(info, after);

/** Clubs with more than the three players allowed. */
export function crowded(team: ScoutPlayer[]) {
  const count = new Map<number, number>();
  team.forEach((p) => count.set(p.team, (count.get(p.team) ?? 0) + 1));
  return Array.from(count).filter(([, n]) => n > FULL_CLUB).map(([club]) => club);
}

export const hitFor = (moves: number, free: number) => Math.max(0, moves - free) * HIT;
export const squadPoints = value;

/** Strength used for the rating: the best eleven with captain, plus a little for a bench that can step in. */
export function strength(team: ScoutPlayer[], weeks: number) {
  let total = 0;
  for (let w = 0; w < weeks; w++) {
    const best = lineup(team, w);
    total += best.total + 0.1 * best.bench.reduce((s, p) => s + p.xp[w], 0);
  }
  return total;
}

/** The strongest squad found for the same money. A search, so very good rather than provably perfect. */
export function bestSquad(squad: ScoutPlayer[], info: Squad, all: ScoutPlayer[], weeks: number) {
  const budget = info.bank + costs(info, squad);
  const sum = new Map(all.map((p) => [p.id, sumXp(p, weeks)]));
  const market = all.filter((p) => sum.get(p.id)! > 0 || squad.includes(p));
  const byPos = [0, 1, 2, 3, 4].map((pos) => market.filter((p) => p.pos === pos));

  /** Swap one player at a time while it helps. `rate` is the points each £0.1m must earn. */
  const climb = (from: ScoutPlayer[], rate: number, limit: number) => {
    let team = from;
    let score = strength(team, weeks) - rate * costs(info, team);
    const worth = (p: ScoutPlayer) => sum.get(p.id)! - rate * costOf(info, p);
    const ranked = byPos.map((list) => [...list].sort((a, b) => worth(b) - worth(a)));
    for (let better = true; better;) {
      better = false;
      for (let i = 0; i < team.length; i++) {
        const spare = limit - costs(info, team) + costOf(info, team[i]);
        const options = ranked[team[i].pos].filter((p) => !team.includes(p) && costOf(info, p) <= spare).slice(0, 10);
        for (const p of options) {
          const next = team.map((x, k) => (k === i ? p : x));
          if (crowded(next).length) continue;
          const s = strength(next, weeks) - rate * costs(info, next);
          if (s > score + 1e-6) { team = next; score = s; better = true; }
        }
      }
    }
    return team;
  };

  // Look for the price of money at which the squad just fits the budget.
  let best = climb(squad, 0, budget);
  let low = 0, high = 0.12 * weeks;
  for (let i = 0; i < 9; i++) {
    const rate = (low + high) / 2;
    const team = climb(squad, rate, Infinity);
    if (costs(info, team) > budget) { low = rate; continue; }
    high = rate;
    const polished = climb(team, 0, budget);
    if (strength(polished, weeks) > strength(best, weeks)) best = polished;
  }
  return best;
}
