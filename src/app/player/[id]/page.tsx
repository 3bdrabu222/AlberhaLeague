'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { ChipTag, Move } from '@/components/Bits';
import { PageTitle, Score } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import PlayerCard from '@/components/PlayerCard';
import PositionChart from '@/components/PositionChart';
import SquadView from '@/components/SquadView';
import { awardsOf } from '@/utils/awards';
import { cardOf } from '@/utils/cards';
import {
  CHIPS, SEASON_WEEKS, WEEKS, chipsLeft, getManager, headToHead, managers, odds, pct, weekAvg, weeksAr, weeksEn,
} from '@/utils/league';

export default function PlayerProfile() {
  const { tx, translatePlayerName, translateTeamName } = useLanguage();
  const m = getManager(Number(useParams().id));
  const [week, setWeek] = useState(WEEKS);

  if (!m) {
    return (
      <div className="text-center py-16 space-y-6">
        <h1 className="title">{tx('هذا اللاعب ليس في الدوري', 'This manager is not in the league')}</h1>
        <Link href="/rankings" className="btn-lime">{tx('افتح الترتيب', 'Open the table')}</Link>
      </div>
    );
  }

  const name = translatePlayerName(m.player.name);
  const titles = awardsOf(m.player.id);
  const card = cardOf(m.player.id);
  const left = chipsLeft(m);
  const scale = Math.max(m.best, ...weekAvg);
  const rivals = managers
    .filter((o) => o !== m)
    .map((o) => ({ o, ...headToHead(m, o) }))
    .sort((a, b) => b.winA - b.winB - (a.winA - a.winB));
  const favourite = rivals[0];
  const nemesis = rivals[rivals.length - 1];

  // Points per week this manager must outscore the leader by to draw level at the end.
  const weeksLeft = SEASON_WEEKS - WEEKS;
  const chase = weeksLeft > 0 ? m.gap / weeksLeft : 0;
  const leaderName = translatePlayerName(managers[0].player.name);

  const facts: [string, string | number][] = [
    [tx('المتوسط', 'Average'), m.avg.toFixed(1)],
    [tx('آخر 5 جولات', 'Last 5 average'), m.form.toFixed(1)],
    [tx('أعلى جولة', 'Best week'), m.best],
    [tx('أسوأ جولة', 'Worst week'), m.worst],
    [tx('جولات فاز بها', 'Weeks won'), m.wins],
    [tx('فرصة اللقب', 'Title odds'), pct(odds[m.player.id].title)],
  ];

  const rival = (r: (typeof rivals)[number], label: string) => (
    <div className="card !p-4 flex items-center gap-4">
      <PlayerAvatar player={r.o.player} size="md" />
      <div className="flex-1">
        <div className="text-sm text-mute">{label}</div>
        <Link href={`/player/${r.o.player.id}`} className="font-bold hover:text-lime">{translatePlayerName(r.o.player.name)}</Link>
      </div>
      <div className="text-sm text-mute text-end">
        <div>{tx('فاز', 'Won')} <span className="num text-xl text-up">{r.winA}</span></div>
        <div>{tx('خسر', 'Lost')} <span className="num text-xl text-down">{r.winB}</span></div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center gap-5">
        <PlayerAvatar player={m.player} size="xl" className={m.gap === 0 ? '!border-lime' : ''} />
        <div className="flex-1 min-w-[10rem]">
          <PageTitle>{name}</PageTitle>
          <p className="text-mute">{m.player.teamName && translateTeamName(m.player.teamName)}</p>
        </div>
        <div className="flex gap-8">
          <div><div className="text-sm text-mute">{tx('المركز', 'Position')}</div><span className="num text-6xl leading-none"><Score value={m.ranks[WEEKS - 1]} from={managers.length} /></span></div>
          <div>
            <div className="text-sm text-mute">{tx('النقاط', 'Points')}</div>
            <span className="num text-6xl leading-none text-lime"><Score value={m.total} /></span>
            {m.gap > 0 && <div className="text-sm text-mute"><span className="num">-{m.gap}</span> {tx('عن المتصدر', 'to the leader')}</div>}
          </div>
        </div>
      </section>

      {titles.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={tx('الألقاب', 'Titles')}>
          {titles.map((a) => (
            <li key={a.key} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${a.shame ? 'border-line text-mute' : 'border-lime'}`}>
              <span aria-hidden>{a.icon}</span> {tx(...a.title)}
            </li>
          ))}
        </ul>
      )}

      <dl className="card !p-0 grid grid-cols-3 md:grid-cols-6 overflow-hidden">
        {facts.map(([label, value]) => (
          <div key={label} className="p-4 text-center">
            <dt className="text-xs sm:text-sm text-mute">{label}</dt>
            <dd><span className="num text-3xl">{value}</span></dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-2">
        <Link href={`/wrapped/${m.player.id}`} className="btn-lime">🎬 {tx('شاهد شريط موسمه', 'Watch their season')}</Link>
      </div>

      {card && (
        <section className="card grid sm:grid-cols-[minmax(0,20rem)_1fr] gap-6 sm:gap-10 items-center">
          <PlayerCard card={card} share className="w-full max-w-xs mx-auto" />
          <div>
            <h2 className="title">{tx('بطاقة اللاعب', 'Manager card')}</h2>
            <p className="text-sm text-mute mb-3">
              {tx('كل تقييم مقارنة ببقية الدوري، والمتوسط 75. السهم هو التغير بعد آخر جولة.', 'Each rating compares with the rest of the league, where 75 is average. Arrows show the change after the last gameweek.')}
            </p>
            <ul>
              {card.skills.map((s) => (
                <li key={s.key} className="flex items-center gap-4 border-b border-line last:border-0 py-2">
                  <span className="num text-3xl w-10 text-center">{s.rating}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold">{tx(...s.name)}</span>
                    <span className="block text-xs sm:text-sm text-mute">
                      {tx(...s.about)}{s.raw !== null && <>: <span className="num text-base text-ink">{s.key === 'luck' ? s.raw : `${s.key === 'scoring' && s.raw > 0 ? '+' : ''}${s.raw.toFixed(1)}`}</span></>}
                    </span>
                  </span>
                  <Move by={s.change} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {chase > 0 && (
        <section className="card flex items-center gap-5">
          <span className="num text-5xl sm:text-6xl text-lime"><Score value={chase} decimals={1} plus /></span>
          <div>
            <h2 className="title">{tx('المطلوب للحاق بالصدارة', 'What it takes to catch up')}</h2>
            <p className="text-sm text-mute">
              {tx(`نقاط أكثر من ${leaderName} في كل جولة، على مدى ${weeksAr(weeksLeft)} متبقية.`, `points more than ${leaderName} every week, for the ${weeksEn(weeksLeft)} left.`)}
            </p>
          </div>
        </section>
      )}

      <section className="card">
        <h2 className="title">{tx('جولة بجولة', 'Week by week')}</h2>
        <p className="text-sm text-mute mb-6">{tx('الأعمدة المضيئة فوق متوسط الدوري، والخط يبين المتوسط في كل جولة.', 'Bright columns beat the league average, marked by the line.')}</p>
        <div className="flex gap-[3px] sm:gap-2">
          {m.entries.map((e, i) => (
            <div key={i} className="flex-1 min-w-0 text-center">
              <div className="relative h-44 flex flex-col justify-end">
                {e && (
                    <div className={`rounded-t ${e.net >= weekAvg[i] ? 'bg-lime' : 'bg-line'}`} style={{ height: `${(Math.max(0, e.net) / scale) * 85}%` }} />
                )}
                <span className="absolute inset-x-0 border-t-2 border-gold" style={{ bottom: `${(weekAvg[i] / scale) * 85}%` }} />
              </div>
              <div className="font-score font-semibold text-base sm:text-xl leading-tight mt-1">{e ? e.net : '–'}</div>
              <span className="num text-xs text-mute">{i + 1}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="title">{tx(`تشكيلة الجولة ${week}`, `Gameweek ${week} lineup`)}</h2>
          <div className="flex gap-2">
            <button onClick={() => setWeek(week - 1)} disabled={week <= 1} className="btn-quiet disabled:opacity-40">{tx('السابقة', 'Previous')}</button>
            <button onClick={() => setWeek(week + 1)} disabled={week >= WEEKS} className="btn-quiet disabled:opacity-40">{tx('التالية', 'Next')}</button>
          </div>
        </div>
        <SquadView managerId={m.player.id} week={week} />
      </section>

      <section className="grid sm:grid-cols-2 gap-4">
        {favourite.winA > favourite.winB && rival(favourite, tx('الضحية المفضلة', 'Favourite victim'))}
        {nemesis.winA < nemesis.winB && rival(nemesis, tx('العقدة', 'Nemesis'))}
      </section>

      <section className="card">
        <h2 className="title mb-4">{tx('المركز بعد كل جولة', 'Position after each gameweek')}</h2>
        <PositionChart key={m.player.id} initial={m.player.id} />
      </section>

      <section className="card">
        <h2 className="title mb-4">{tx('الخواص', 'Chips')}</h2>
        <ul className="grid sm:grid-cols-2 gap-x-8">
          {CHIPS.map((c) => {
            const plays = m.entries.flatMap((e, i) => (e?.chip === c ? [{ week: i + 1, net: e.net }] : []));
            return (
              <li key={c} className="flex items-center justify-between gap-3 py-3 border-b border-line text-sm">
                <ChipTag chip={c} />
                <span className="text-end">
                  {plays.map((p) => (
                    <span key={p.week} className="block">{tx(`الجولة ${p.week}`, `GW${p.week}`)}: <span className="num text-lg">{p.net}</span></span>
                  ))}
                  {left.includes(c) && <span className="block text-lime font-semibold">{tx('متاحة الآن', 'Available now')}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
