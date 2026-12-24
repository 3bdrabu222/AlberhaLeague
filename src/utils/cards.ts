import { Manager, WEEKS, managers, weekAvg } from '@/utils/league';
import { getSquad } from '@/utils/squads';

/*
 * Manager cards. Each skill is measured from saved gameweeks, then placed on a
 * 40-99 scale against the other managers: the league average is always 75.
 */

export type SkillKey = 'scoring' | 'captain' | 'transfers' | 'bench' | 'steady' | 'luck';
export type Tier = 'gold' | 'silver' | 'bronze';

export interface Skill {
  key: SkillKey;
  name: [string, string];
  /** What the raw number means. */
  about: [string, string];
  /** null when there is nothing to measure yet. */
  raw: number | null;
  rating: number;
  /** Change since the previous gameweek. */
  change: number;
}

export interface ManagerCard {
  id: number;
  overall: number;
  change: number;
  tier: Tier;
  nickname: [string, string];
  skills: Skill[];
}

const SKILLS: { key: SkillKey; weight: number; low?: boolean; name: [string, string]; about: [string, string]; nickname: [string, string] }[] = [
  { key: 'scoring', weight: 50, name: ['التسجيل', 'Scoring'], about: ['فرق نقاطه عن متوسط الدوري في الجولة', 'points against the league average each week'], nickname: ['الهداف', 'The scorer'] },
  { key: 'captain', weight: 15, name: ['الكابتن', 'Captain'], about: ['متوسط نقاط كابتنه قبل المضاعفة', 'average captain points before doubling'], nickname: ['صانع الكباتن', 'Captain picker'] },
  { key: 'transfers', weight: 15, name: ['الانتقالات', 'Transfers'], about: ['نقاط كل لاعب جديد في أول جولة له، بعد الخصم', 'points per signing in their first week, after hits'], nickname: ['تاجر السوق', 'The dealer'] },
  { key: 'bench', weight: 10, low: true, name: ['الدكة', 'Bench'], about: ['متوسط ما يضيع على الدكة، والأقل أفضل', 'average points left on the bench, lower is better'], nickname: ['المدرب', 'The coach'] },
  { key: 'steady', weight: 10, low: true, name: ['الثبات', 'Steady'], about: ['تذبذبه حول متوسط الدوري، والأقل أفضل', 'swing around the league average, lower is better'], nickname: ['الصخرة', 'The rock'] },
  { key: 'luck', weight: 0, name: ['الحظ', 'Luck'], about: ['نقاط جاءته من التبديل التلقائي ونائب الكابتن، ولا تدخل في التقييم العام', 'points from auto subs and the vice-captain, not part of the overall'], nickname: ['المحظوظ', 'The lucky one'] },
];

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const spread = (a: number[], avg: number) => Math.sqrt(a.reduce((s, v) => s + (v - avg) ** 2, 0) / a.length);

/** Raw skill numbers from gameweek 1 to `last`. */
const measure = (m: Manager, last: number): Record<SkillKey, number | null> => {
  const edge: number[] = [], captain: number[] = [], bench: number[] = [];
  let luck = 0, squads = 0, signed = 0, signedPoints = 0;
  let owned: Set<number> | null = null;

  for (let week = 1; week <= last; week++) {
    const entry = m.entries[week - 1];
    if (entry) edge.push(entry.net - weekAvg[week - 1]);

    const squad = getSquad(m.player.id, week);
    if (!squad) continue;
    squads++;
    const picks = [...squad.starters, ...squad.bench];
    if (squad.captain) captain.push(squad.captain.points);
    // On a Bench Boost the bench plays, so nothing is wasted.
    if (entry?.chip !== 'Bench Boost') bench.push(squad.benchPoints);
    luck += picks.reduce((s, p) => s + (p.cameOn ? p.points : 0) + (p.role === 'V' && p.mult > 1 ? p.points : 0), 0);

    // A Free Hit squad is borrowed for one week: it is neither a signing nor the squad to compare with next.
    if (entry?.chip === 'Free Hit') continue;
    if (owned) {
      const fresh = picks.filter((p) => !owned!.has(p.id));
      signed += fresh.length;
      signedPoints += fresh.reduce((s, p) => s + p.points, 0) - (entry?.cost ?? 0);
    }
    owned = new Set(picks.map((p) => p.id));
  }

  const scoring = mean(edge);
  return {
    scoring,
    captain: mean(captain),
    transfers: signed ? signedPoints / signed : null,
    bench: mean(bench),
    steady: edge.length >= 3 ? spread(edge, scoring!) : null,
    luck: squads ? luck : null,
  };
};

const rate = (last: number) => {
  const raws = managers.map((m) => measure(m, last));
  const ratings = managers.map(() => ({}) as Record<SkillKey, number>);
  for (const { key, low } of SKILLS) {
    const known = raws.flatMap((r) => (r[key] === null ? [] : [r[key]!]));
    const avg = mean(known) ?? 0;
    const sd = known.length ? spread(known, avg) : 0;
    raws.forEach((r, i) => {
      const z = r[key] === null || sd < 1e-9 ? 0 : ((r[key]! - avg) / sd) * (low ? -1 : 1);
      ratings[i][key] = Math.round(Math.min(99, Math.max(40, 75 + z * 12)));
    });
  }
  return managers.map((_, i) => ({
    raw: raws[i],
    rating: ratings[i],
    overall: Math.round(SKILLS.reduce((s, k) => s + ratings[i][k.key] * k.weight, 0) / 100),
  }));
};

const tierOf = (overall: number): Tier => (overall >= 80 ? 'gold' : overall >= 70 ? 'silver' : 'bronze');

/** Best card first. */
export const cards: ManagerCard[] = (() => {
  if (!WEEKS) return [];
  const now = rate(WEEKS);
  const before = WEEKS > 1 ? rate(WEEKS - 1) : now;
  return managers
    .map((m, i) => {
      const skills = SKILLS.map((s) => ({
        key: s.key, name: s.name, about: s.about,
        raw: now[i].raw[s.key],
        rating: now[i].rating[s.key],
        change: now[i].rating[s.key] - before[i].rating[s.key],
      }));
      const top = skills.reduce((a, b) => (b.rating > a.rating ? b : a));
      return {
        id: m.player.id,
        overall: now[i].overall,
        change: now[i].overall - before[i].overall,
        tier: tierOf(now[i].overall),
        nickname: SKILLS.find((s) => s.key === top.key)!.nickname,
        skills,
      };
    })
    .sort((a, b) => b.overall - a.overall);
})();

export const cardOf = (id: number) => cards.find((c) => c.id === id);
