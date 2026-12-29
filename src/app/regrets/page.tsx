'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { PageTitle } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import { KINDS, Regret, RegretKind, regrets, tellRegret } from '@/utils/regrets';
import { WEEKS, getManager, managers, pointsAr, pointsEn } from '@/utils/league';

const KIND_KEYS = Object.keys(KINDS) as RegretKind[];
const PAGE = 9;

export default function Regrets() {
  const { tx, translatePlayerName } = useLanguage();
  const [who, setWho] = useState<number | null>(null);
  const [kind, setKind] = useState<RegretKind | null>(null);
  const [shown, setShown] = useState(PAGE);
  const name = (id: number) => translatePlayerName(getManager(id)!.player.name);

  const list = regrets.filter((r) => (who === null || r.id === who) && (kind === null || r.kind === kind));
  const [first, ...rest] = list;

  const share = (r: Regret) => {
    const text = [
      `🏛️ *${tx('متحف الندم', 'The regret museum')}*`,
      `${KINDS[r.kind].icon} ${name(r.id)}${tx('،', ',')} ${tx(`الجولة ${r.week}`, `gameweek ${r.week}`)}`,
      tx(...tellRegret(r)),
      tx(`الخسارة: ${pointsAr(r.lost)} 😭`, `Cost: ${pointsEn(r.lost)} 😭`),
      `${window.location.origin}/regrets`,
    ].join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const exhibit = (r: Regret, big = false) => (
    <article key={`${r.id}-${r.week}-${r.kind}`} className={`rounded-xl border-4 border-gold bg-panel p-1 ${big ? 'sm:col-span-2 lg:col-span-3' : ''}`}>
      <div className={`h-full border border-gold rounded-md p-4 flex flex-col gap-3 ${big ? 'sm:p-8' : ''}`}>
        <div className="flex items-start justify-between gap-3">
          <span className={`font-display leading-tight ${big ? 'text-3xl sm:text-4xl' : 'text-xl'}`}><span aria-hidden>{KINDS[r.kind].icon}</span> {tx(...KINDS[r.kind].name)}</span>
          <span className={`num text-down leading-none ${big ? 'text-7xl sm:text-8xl' : 'text-5xl'}`}>-{r.lost}</span>
        </div>
        <p className={big ? 'text-lg' : 'text-sm'}>{tx(...tellRegret(r))}</p>
        <div className="mt-auto flex items-center gap-2 pt-1">
          <PlayerAvatar player={getManager(r.id)!.player} />
          <span className="flex-1 min-w-0">
            <Link href={`/player/${r.id}`} className="block font-bold text-sm hover:text-lime">{name(r.id)}</Link>
            <span className="text-xs text-mute">{tx(`الجولة ${r.week}`, `Gameweek ${r.week}`)}</span>
          </span>
          <button onClick={() => share(r)} className="btn-quiet !px-3">{tx('أرسلها للقروب', 'Send to the group')}</button>
        </div>
      </div>
    </article>
  );

  const pick = <T,>(set: (v: T) => void) => (v: T) => { set(v); setShown(PAGE); };
  const setManager = pick(setWho), setType = pick(setKind);
  const tab = (on: boolean) => `btn !px-3 shrink-0 ${on ? 'bg-lime text-on-lime' : 'bg-raise text-ink hover:bg-line'}`;
  const th = 'py-3 px-2 text-xs sm:text-sm font-semibold text-mute';

  // One line per manager: how much each kind of decision cost him over the season.
  const bill = managers
    .map((m) => {
      const mine = regrets.filter((r) => r.id === m.player.id);
      return { m, sums: KIND_KEYS.map((k) => mine.filter((r) => r.kind === k).reduce((s, r) => s + r.lost, 0)), worst: mine[0]?.lost ?? 0 };
    })
    .sort((a, b) => b.worst - a.worst);

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{tx('متحف الندم', 'The regret museum')}</PageTitle>
        <p className="text-mute mt-1">{tx(`أغلى القرارات الخاطئة حتى الجولة ${WEEKS}. الدخول مجاني، والطقطقة إجبارية.`, `The costliest decisions up to gameweek ${WEEKS}. Entry is free, teasing is mandatory.`)}</p>
      </div>

      <div className="space-y-2">
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          <button onClick={() => setManager(null)} aria-pressed={who === null} className={tab(who === null)}>{tx('الكل', 'Everyone')}</button>
          {managers.map((m) => (
            <button key={m.player.id} onClick={() => setManager(m.player.id)} aria-pressed={who === m.player.id} className={tab(who === m.player.id)}>
              <PlayerAvatar player={m.player} size="xs" />{name(m.player.id)}
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          <button onClick={() => setType(null)} aria-pressed={kind === null} className={tab(kind === null)}>{tx('كل الأنواع', 'All kinds')}</button>
          {KIND_KEYS.map((k) => (
            <button key={k} onClick={() => setType(k)} aria-pressed={kind === k} className={tab(kind === k)}><span aria-hidden>{KINDS[k].icon}</span>{tx(...KINDS[k].name)}</button>
          ))}
        </div>
      </div>

      {first ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {exhibit(first, true)}
          {rest.slice(0, shown).map((r) => exhibit(r))}
        </div>
      ) : (
        <p className="card text-center">{tx('لا يوجد ندم هنا. إما محظوظ أو عبقري.', 'No regrets here. Lucky or a genius.')}</p>
      )}
      {rest.length > shown && <button onClick={() => setShown(shown + PAGE)} className="btn-quiet w-full">{tx('اعرض المزيد', 'Show more')}</button>}

      <section className="card">
        <h2 className="title">{tx('فاتورة الندم', 'The bill')}</h2>
        <p className="text-sm text-mute mb-4">{tx('مجموع النقاط التي ضاعت على كل لاعب في كل نوع هذا الموسم.', 'Points each manager lost to every kind of decision this season.')}</p>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line">
              <tr>
                <th className={`${th} text-start`}>{tx('اللاعب', 'Manager')}</th>
                {KIND_KEYS.map((k) => <th key={k} className={th}><span className="block text-lg" aria-hidden>{KINDS[k].icon}</span>{tx(...KINDS[k].name)}</th>)}
              </tr>
            </thead>
            <tbody>
              {bill.map(({ m, sums }) => (
                <tr key={m.player.id} className="border-b border-line last:border-0">
                  <td className="py-2 px-2 text-sm font-semibold">{name(m.player.id)}</td>
                  {sums.map((s, i) => (
                    <td key={i} className="text-center px-2">
                      <span className={`num text-2xl ${s > 0 && s === Math.max(...bill.map((b) => b.sums[i])) ? 'text-down' : ''}`}>{s}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
