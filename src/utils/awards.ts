import { chipPlays, managers, Manager, movement, pointsAr, pointsEn, weeks, weeksAr, weeksEn } from '@/utils/league';
import { squadSeason } from '@/utils/squads';

export interface Award {
  key: string;
  icon: string;
  title: [string, string];
  /** Everyone sharing the title. */
  ids: number[];
  value: string;
  detail: [string, string];
  shame?: boolean;
}

const topBy = (score: (m: Manager) => number) => {
  const max = Math.max(...managers.map(score));
  return { max, ids: managers.filter((m) => score(m) === max).map((m) => m.player.id) };
};

/** Consistency only means something after a few gameweeks. */
const settled = (m: Manager) => m.entries.filter(Boolean).length >= 3;

const CHIP_AR: Record<string, string> = { Wildcard: 'وايلد كارد', 'Bench Boost': 'بنش بوست', 'Free Hit': 'فري هت', 'Triple Captain': 'تريبل كابتن' };
const signed = (n: number) => `${n >= 0 ? '+' : '-'}${Math.abs(Math.round(n))}`;
const inWeek = (w: number): [string, string] => [`في الجولة ${w}`, `in gameweek ${w}`];

const when = (show: boolean, award: Award): Award[] => (show ? [award] : []);

const build = (): Award[] => {
  const all = weeks.flatMap((w, i) => w.map((e) => ({ ...e, week: i + 1 })));
  const high = all.reduce((a, b) => (b.net > a.net ? b : a));
  const low = all.reduce((a, b) => (b.net < a.net ? b : a));

  const wins = topBy((m) => m.wins);
  const spoons = topBy((m) => m.spoons);
  const seconds = topBy((m) => m.entries.filter((e) => e?.rank === 2).length);
  const throne = topBy((m) => m.weeksOnTop);
  const form = topBy((m) => m.form);
  const steady = topBy((m) => (settled(m) ? -m.sd : -Infinity));
  const wild = topBy((m) => (settled(m) ? m.sd : -Infinity));
  const hits = topBy((m) => m.hits);

  const maxCaptain = Math.max(...squadSeason.map((s) => s.captainPoints));
  const maxBench = Math.max(...squadSeason.map((s) => s.benchPoints));

  const jumps = managers
    .flatMap((m) => weeks.map((_, i) => ({ id: m.player.id, week: i + 1, by: movement(m, i + 1) })))
    .sort((a, b) => b.by - a.by);
  const bestChip = chipPlays[0];
  const worstChip = chipPlays[chipPlays.length - 1];
  const settledCount = managers.filter(settled).length;

  return [
    { key: 'wins', icon: '🏆', title: ['ملك الجولات', 'Gameweek king'], ids: wins.ids, value: `${wins.max}`, detail: [`فاز في ${weeksAr(wins.max)}`, `won ${weeksEn(wins.max)}`] },
    { key: 'throne', icon: '👑', title: ['صاحب الكرسي', 'Throne holder'], ids: throne.ids, value: `${throne.max}`, detail: [`${weeksAr(throne.max)} في الصدارة`, `${weeksEn(throne.max)} at the top`] },
    { key: 'form', icon: '🔥', title: ['الأكثر سخونة', 'Red hot'], ids: form.ids, value: form.max.toFixed(1), detail: ['متوسط آخر 5 جولات', 'average over the last 5'] },
    { key: 'high', icon: '💥', title: ['أعلى جولة في الموسم', 'Highest score'], ids: [high.id], value: `${high.net}`, detail: inWeek(high.week) },
    ...when(settledCount > 1, { key: 'steady', icon: '🧱', title: ['الصخرة', 'The rock'], ids: steady.ids, value: `±${(-steady.max).toFixed(0)}`, detail: ['أقل تذبذب بين الجولات', 'least variation week to week'] }),
    ...when(jumps[0].by > 0, { key: 'jump', icon: '🚀', title: ['أكبر قفزة', 'Biggest leap'], ids: [jumps[0].id], value: `+${jumps[0].by}`, detail: [`مراكز ${inWeek(jumps[0].week)[0]}`, `places ${inWeek(jumps[0].week)[1]}`] }),
    ...(bestChip
      ? [{ key: 'chip', icon: '🎯', title: ['ضربة معلم', 'Masterstroke'] as [string, string], ids: [bestChip.id], value: signed(bestChip.gain), detail: [`${CHIP_AR[bestChip.chip]} فوق متوسط الجولة ${bestChip.week}`, `${bestChip.chip} vs the gameweek ${bestChip.week} average`] as [string, string] }]
      : []),
    ...(maxCaptain > 0
      ? [{ key: 'captain', icon: '🧠', title: ['عقل الكابتن', 'Captain’s brain'] as [string, string], ids: squadSeason.filter((s) => s.captainPoints === maxCaptain).map((s) => s.id), value: `${maxCaptain}`, detail: ['نقطة من الكباتن هذا الموسم', 'points from captains this season'] as [string, string] }]
      : []),
    ...(maxBench > 0
      ? [{ key: 'bench', icon: '🪑', title: ['دكة من ذهب', 'Golden bench'] as [string, string], ids: squadSeason.filter((s) => s.benchPoints === maxBench).map((s) => s.id), value: `${maxBench}`, detail: ['نقطة ضاعت على الدكة', 'points left on the bench'] as [string, string], shame: true }]
      : []),
    ...when(seconds.max > 0, { key: 'second', icon: '🥈', title: ['الوصيف الدائم', 'Always the bridesmaid'], ids: seconds.ids, value: `${seconds.max}`, detail: [`${weeksAr(seconds.max)} في المركز الثاني`, `${weeksEn(seconds.max)} in second`], shame: true }),
    { key: 'spoon', icon: '🥄', title: ['الملعقة الخشبية', 'Wooden spoon'], ids: spoons.ids, value: `${spoons.max}`, detail: [`الأخير في ${weeksAr(spoons.max)}`, `last in ${weeksEn(spoons.max)}`], shame: true },
    ...when(settledCount > 1, { key: 'wild', icon: '🎢', title: ['قطار الموت', 'Rollercoaster'], ids: wild.ids, value: `±${wild.max.toFixed(0)}`, detail: ['أكبر تذبذب بين الجولات', 'wildest swings week to week'], shame: true }),
    ...(hits.max > 0
      ? [{ key: 'hits', icon: '💸', title: ['مدمن الانتقالات', 'Transfer addict'] as [string, string], ids: hits.ids, value: `-${hits.max}`, detail: [`خسر ${pointsAr(hits.max)} في الانتقالات`, `${pointsEn(hits.max)} burned on hits`] as [string, string], shame: true }]
      : []),
    ...(worstChip && worstChip.gain < 0
      ? [{ key: 'badchip', icon: '🤦', title: ['خاصية ضائعة', 'Wasted chip'] as [string, string], ids: [worstChip.id], value: signed(worstChip.gain), detail: [`${CHIP_AR[worstChip.chip]} تحت متوسط الجولة ${worstChip.week}`, `${worstChip.chip} vs the gameweek ${worstChip.week} average`] as [string, string], shame: true }]
      : []),
    { key: 'low', icon: '🧊', title: ['أبرد جولة في الموسم', 'Lowest score'], ids: [low.id], value: `${low.net}`, detail: inWeek(low.week), shame: true },
  ];
};

export const awards: Award[] = weeks.length ? build() : [];

export const awardsOf = (id: number) => awards.filter((a) => a.ids.includes(id));
