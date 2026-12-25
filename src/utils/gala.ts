import { cup } from '@/utils/cup';
import { Chip, Manager, SEASON_WEEKS, WEEKS, chipPlays, countAr, managers, pointsAr, pointsEn, weeksAr, weeksEn } from '@/utils/league';
import { Calls, standings } from '@/utils/predictions';
import { regrets, tellRegret } from '@/utils/regrets';
import { getSquad, squadSeason } from '@/utils/squads';
import { copyTable, signings } from '@/utils/twins';

/* End-of-season prizes, in the order they are handed out: small jokes first, the title last. */

type Text = [ar: string, en: string];
export interface Nominee { id: number; value: number; show: string; note: Text }
export interface Prize {
  key: string;
  icon: string;
  title: Text;
  /** Read out before the winner is known. */
  intro: Text;
  /** In no telling order, so the list gives nothing away. */
  nominees: Nominee[];
  /** Usually one; more when they are level. */
  winners: Nominee[];
  shame?: boolean;
}

export const seasonOver = WEEKS >= SEASON_WEEKS;

const CHIP_AR: Record<Chip, string> = { Wildcard: 'وايلد كارد', 'Bench Boost': 'بنش بوست', 'Free Hit': 'فري هت', 'Triple Captain': 'تريبل كابتن' };
const timesAr = (n: number) => countAr(n, 'مرة واحدة', 'مرتين', 'مرات', 'مرة');

const prize = (about: Omit<Prize, 'nominees' | 'winners'>, found: (Nominee | null)[]): Prize[] => {
  const list = found.filter((n): n is Nominee => !!n && n.value > 0).sort((a, b) => b.value - a.value);
  if (!list.length) return [];
  const winners = list.filter((n) => n.value === list[0].value);
  return [{ ...about, winners, nominees: list.slice(0, Math.max(3, winners.length)).sort((a, b) => a.id - b.id) }];
};
const each = (make: (m: Manager, id: number) => Nominee | null) => managers.map((m) => make(m, m.player.id));

/** Everything a signing scored in the line-up until he was sold. */
const bestSigning = (m: Manager): Nominee | null =>
  signings[m.player.id]
    .map(({ week, player }) => {
      let points = 0, played = 0;
      for (let w = week; w <= WEEKS; w++) {
        const squad = getSquad(m.player.id, w);
        if (!squad || m.entries[w - 1]?.chip === 'Free Hit') continue;
        const pick = [...squad.starters, ...squad.bench].find((p) => p.id === player.id);
        if (!pick) break;
        if (pick.mult) { points += pick.points; played++; }
      }
      return { id: m.player.id, value: points, show: `${points}`, note: [`${player.name}: جاء في الجولة ${week}، ولعب ${weeksAr(played)}`, `${player.name}: signed in gameweek ${week}, played ${weeksEn(played)}`] as Text };
    })
    .sort((a, b) => b.value - a.value)[0] ?? null;

export const buildGala = (calls?: Calls): Prize[] => {
  const cupFinal = cup?.champion ? cup.rounds[cup.rounds.length - 1][0] : null;
  const low = Math.min(...managers.map((m) => m.total));
  return [
    ...prize({ key: 'copy', icon: '📋', title: ['أفضل مقلّد', 'Best copycat'], intro: ['لماذا تفكر، وغيرك فكّر قبلك؟', 'Why think when someone already has?'], shame: true },
      copyTable.map((c) => ({ id: c.id, value: c.copied, show: `${c.copied}`, note: [`${countAr(c.copied, 'تعاقد واحد', 'تعاقدان', 'تعاقدات', 'تعاقداً')} سبقه إليها غيره`, `${c.copied} signings someone else made first`] }))),
    ...prize({ key: 'bench', icon: '🪑', title: ['الدكة الذهبية', 'The golden bench'], intro: ['نقاط كثيرة، في المكان الخطأ.', 'So many points, all in the wrong place.'], shame: true },
      squadSeason.map((s) => ({ id: s.id, value: s.benchPoints, show: `${s.benchPoints}`, note: ['نقطة تفرجت من الدكة', 'points watched from the bench'] }))),
    ...prize({ key: 'regret', icon: '😭', title: ['ندم الموسم', 'Regret of the season'], intro: ['قرار واحد يكفي ليُذكر العمر كله.', 'One decision, remembered forever.'], shame: true },
      each((_, id) => { const r = regrets.find((x) => x.id === id); return r ? { id, value: r.lost, show: `-${r.lost}`, note: [`الجولة ${r.week}: ${tellRegret(r)[0]}`, `Gameweek ${r.week}: ${tellRegret(r)[1]}`] } : null; })),
    ...prize({ key: 'spoons', icon: '🥄', title: ['جامع الملاعق', 'The spoon collector'], intro: ['مطبخه لا ينقصه شيء.', 'A kitchen that lacks nothing.'], shame: true },
      each((m, id) => ({ id, value: m.spoons, show: `${m.spoons}`, note: [`الأخير في ${weeksAr(m.spoons)}`, `Last in ${weeksEn(m.spoons)}`] }))),
    ...(calls ? prize({ key: 'oracle', icon: '🔮', title: ['عرّاف الموسم', 'Oracle of the season'], intro: ['من رأى المستقبل قبل أن يحدث؟', 'Who saw it all coming?'] },
      standings(calls).map((s) => ({ id: s.m.player.id, value: s.points, show: `${s.points}`, note: [`نقطة في التوقعات، من ${weeksAr(s.calls)}`, `prediction points from ${weeksEn(s.calls)}`] }))) : []),
    ...prize({ key: 'signing', icon: '🤝', title: ['صفقة الموسم', 'Signing of the season'], intro: ['دخل الفريق ضيفاً، وصار صاحب البيت.', 'Arrived as a guest, became the landlord.'] }, each(bestSigning)),
    ...prize({ key: 'captain', icon: '🧢', title: ['عقل الكابتن', 'Captain’s brain'], intro: ['الشارة أمانة، وهؤلاء صانوها.', 'The armband is a duty, and some take it seriously.'] },
      squadSeason.map((s) => ({ id: s.id, value: s.captainPoints, show: `${s.captainPoints}`, note: s.bestCaptain
        ? [`نقطة من الكباتن، أفضلهم ${s.bestCaptain.name} في الجولة ${s.bestCaptain.week}`, `captain points, the best from ${s.bestCaptain.name} in gameweek ${s.bestCaptain.week}`]
        : ['نقطة من الكباتن', 'captain points'] }))),
    ...prize({ key: 'chip', icon: '🎯', title: ['ضربة الموسم', 'Masterstroke of the season'], intro: ['الخاصية الصحيحة في الجولة الصحيحة.', 'The right chip in the right week.'] },
      each((_, id) => { const c = chipPlays.find((x) => x.id === id); return c ? { id, value: Math.round(c.gain), show: `+${Math.round(c.gain)}`, note: [`${CHIP_AR[c.chip]} في الجولة ${c.week}، فوق متوسط الدوري`, `${c.chip} in gameweek ${c.week}, above the league average`] } : null; })),
    ...prize({ key: 'night', icon: '💥', title: ['ليلة الموسم', 'Night of the season'], intro: ['ليلة واحدة، والقروب كله صامت.', 'One night that silenced the group chat.'] },
      each((m, id) => { const w = m.entries.findIndex((e) => e?.net === m.best) + 1; return w ? { id, value: m.best, show: `${m.best}`, note: [`نقطة في الجولة ${w}`, `points in gameweek ${w}`] } : null; })),
    ...prize({ key: 'wins', icon: '🏅', title: ['ملك الجولات', 'Gameweek king'], intro: ['من فاز أكثر من غيره؟', 'Who won more weeks than anyone?'] },
      each((m, id) => ({ id, value: m.wins, show: `${m.wins}`, note: [`بطل الجولة ${timesAr(m.wins)}`, `Won ${weeksEn(m.wins)}`] }))),
    ...(cupFinal?.a && cupFinal.b ? [{
      key: 'cup', icon: '🏆', title: ['كأس الدوري', 'The league cup'] as Text, intro: ['اثنان وصلا إلى النهائي، وكأس واحدة.', 'Two finalists, one cup.'] as Text,
      ...(() => {
        const sides = [cupFinal.a!, cupFinal.b!].map((s) => ({ id: s.id, value: s.total, show: `${s.total}`, note: ['نقطة في النهائي', 'points in the final'] as Text }));
        return { nominees: [...sides].sort((a, b) => a.id - b.id), winners: sides.filter((s) => s.id === cup!.champion) };
      })(),
    }] : []),
    ...prize({ key: 'last', icon: '🐷', title: ['الخنزير الذهبي', 'The golden pig'], intro: ['أغلى جائزة لا يريدها أحد: صاحب المركز الأخير.', 'The finest prize nobody wants: last place in the league.'] },
      // Fewest points wins this one, so the score is turned around for sorting.
      each((m, id) => ({ id, value: 100000 - m.total, show: `${m.total}`, note: m.total === low ? ['نقطة، وآخر الترتيب', 'points, and last in the table'] : ['نقطة، ونجا', 'points, and safe'] }))),
    ...prize({ key: 'champion', icon: '👑', title: ['بطل الدوري', 'The champion'], intro: [`${weeksAr(WEEKS)}، والكرسي لواحد فقط.`, `${weeksEn(WEEKS)}, and one chair.`] },
      each((m, id) => ({ id, value: m.total, show: `${m.total}`, note: m.gap ? [`بفارق ${pointsAr(m.gap)} عن البطل`, `${pointsEn(m.gap)} behind`] : ['نقطة، والقمة له', 'points, top of the table'] }))),
  ];
};
