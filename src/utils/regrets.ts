import { WEEKS, managers } from '@/utils/league';
import { Squad, getSquad, transfersOf } from '@/utils/squads';

/* The regret museum: decisions that cost points, measured against what the manager already had. */

export type RegretKind = 'captain' | 'bench' | 'sale' | 'hit';
export interface Regret {
  id: number;
  week: number;
  kind: RegretKind;
  /** Points a better decision would have added. */
  lost: number;
  bad: { name: string; points: number };
  good: { name: string; points: number };
}

const LINE_MIN: Record<number, number> = { 1: 1, 2: 3, 3: 2, 4: 1 };

const captainRegret = (squad: Squad) => {
  if (!squad.captain) return null;
  const best = squad.starters.reduce((a, b) => (b.points > a.points ? b : a));
  return { lost: (best.points - squad.captain.points) * (Math.max(2, squad.captain.mult) - 1), bad: squad.captain, good: best };
};

/** The best single swap from the bench that keeps a legal formation. */
const benchRegret = (squad: Squad) => {
  const inLine = (pos: number) => squad.starters.filter((p) => p.pos === pos).length;
  return squad.bench
    .flatMap((good) => squad.starters
      .filter((bad) => bad.pos === good.pos || (bad.pos !== 1 && good.pos !== 1 && inLine(bad.pos) > LINE_MIN[bad.pos]))
      .map((bad) => ({ lost: good.points - bad.points, bad, good })))
    .sort((a, b) => b.lost - a.lost)[0] ?? null;
};

/** Every regret, most painful first. */
export const regrets: Regret[] = managers.flatMap((m) => {
  const id = m.player.id;
  const list: Regret[] = [];
  const add = (week: number, kind: RegretKind, r: { lost: number; bad: { name: string; points: number }; good: { name: string; points: number } } | null) => {
    if (r && r.lost > 0) list.push({ id, week, kind, lost: r.lost, bad: { name: r.bad.name, points: r.bad.points }, good: { name: r.good.name, points: r.good.points } });
  };

  for (let week = 1; week <= WEEKS; week++) {
    const squad = getSquad(id, week);
    if (!squad) continue;
    add(week, 'captain', captainRegret(squad));
    if (m.entries[week - 1]?.chip !== 'Bench Boost') add(week, 'bench', benchRegret(squad));
  }

  for (const t of transfersOf(m)) {
    // Sales are like for like: a sold player against the weakest signing in his position.
    const sales = t.sold.flatMap((good) => {
      const bad = t.signed.filter((s) => s.pos === good.pos).sort((a, b) => a.points - b.points)[0];
      return bad ? [{ lost: good.points - bad.points, bad, good }] : [];
    }).sort((a, b) => b.lost - a.lost);
    add(t.week, 'sale', sales[0] ?? null);
    if (t.cost > 0) {
      const sum = (l: { points: number }[]) => l.reduce((s, p) => s + p.points, 0);
      const bad = { name: t.signed.map((p) => p.name).join(' + '), points: sum(t.signed) };
      const good = { name: t.sold.map((p) => p.name).join(' + '), points: sum(t.sold) };
      add(t.week, 'hit', { lost: t.cost + good.points - bad.points, bad, good });
    }
  }
  return list;
}).sort((a, b) => b.lost - a.lost || b.week - a.week);

export const KINDS: Record<RegretKind, { icon: string; name: [string, string] }> = {
  captain: { icon: '🧢', name: ['كابتن غلط', 'Wrong captain'] },
  bench: { icon: '🪑', name: ['منسي على الدكة', 'Left on the bench'] },
  sale: { icon: '👋', name: ['باعه فانفجر', 'Sold too soon'] },
  hit: { icon: '💸', name: ['خصم على الفاضي', 'Hit for nothing'] },
};

/** `you` speaks to the manager directly. */
export const tellRegret = ({ kind, bad: b, good: g }: Regret, you = false): [string, string] => {
  // The invisible mark keeps a minus sign in front of its number inside Arabic text.
  const fix = (p: Regret['bad']) => ({ name: p.name, points: p.points < 0 ? `\u200e${p.points}` : p.points });
  const r = { bad: fix(b), good: fix(g) };
  return ({
  captain: [
    `${you ? 'أعطيت' : 'أعطى'} الشارة لـ ${r.bad.name} (${r.bad.points})، وكان في ${you ? 'تشكيلتك' : 'تشكيلته'} ${r.good.name} (${r.good.points}).`,
    `Captained ${r.bad.name} (${r.bad.points}) with ${r.good.name} (${r.good.points}) in the team.`,
  ],
  bench: [
    `${you ? 'تركت' : 'ترك'} ${r.good.name} (${r.good.points}) على الدكة، ${you ? 'ولعبت' : 'ولعب'} بـ ${r.bad.name} (${r.bad.points}).`,
    `Benched ${r.good.name} (${r.good.points}) and played ${r.bad.name} (${r.bad.points}).`,
  ],
  sale: [
    `${you ? 'بعت' : 'باع'} ${r.good.name} فجاب ${r.good.points} في نفس الجولة، ${you ? 'وجئت' : 'وجاء'} بـ ${r.bad.name} (${r.bad.points}).`,
    `Sold ${r.good.name}, who scored ${r.good.points} that very week, for ${r.bad.name} (${r.bad.points}).`,
  ],
  hit: [
    `${you ? 'دفعت خصماً لتجيب' : 'دفع خصماً ليجيب'} ${r.bad.name} (${r.bad.points}) بدل ${r.good.name} (${r.good.points}).`,
    `Took a hit to bring in ${r.bad.name} (${r.bad.points}) for ${r.good.name} (${r.good.points}).`,
  ],
}[kind] as [string, string]);
};
