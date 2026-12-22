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
