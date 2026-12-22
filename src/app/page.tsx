'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { ChipTag } from '@/components/Bits';
import PlayerAvatar from '@/components/PlayerAvatar';
import Predict from '@/components/Predict';
import RaceTrack from '@/components/RaceTrack';
import Recap from '@/components/Recap';
import {
  CHIP_DEADLINE, SEASON_WEEKS, WEEKS, chipsLeft, currentHalf, getManager, losersOf, managers, movement,
  odds, pct, pointsAr, pointsEn, weekAvg, weeksAr, weeksEn, winnersOf,
} from '@/utils/league';

export default function Home() {
  const { tx, translatePlayerName } = useLanguage();
  const name = (id: number) => translatePlayerName(getManager(id)!.player.name);
  const [first, second] = managers;
  const lead = first.total - second.total;
  const winners = winnersOf(WEEKS);
  const losers = losersOf(WEEKS);
  const climber = [...managers].sort((a, b) => movement(b) - movement(a))[0];
  const byOdds = [...managers].sort((a, b) => odds[b.player.id].title - odds[a.player.id].title);
  const chipWeeksLeft = (currentHalf === 1 ? CHIP_DEADLINE : SEASON_WEEKS) - WEEKS;
  const left = SEASON_WEEKS - WEEKS;

  const facts = [
    { label: tx('بطل الجولة', 'Gameweek winner'), ids: winners.map((e) => e.id), value: winners[0].net, tone: 'text-lime' },
    { label: tx('الملعقة الخشبية', 'Wooden spoon'), ids: losers.map((e) => e.id), value: losers[0].net, tone: 'text-down' },
    ...(movement(climber) > 0
      ? [{ label: tx('أكبر صعود', 'Biggest climb'), ids: [climber.player.id], value: `+${movement(climber)}`, tone: 'text-up' }]
      : []),
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="title-page">
          {lead > 0
            ? tx(`${name(first.player.id)} في الصدارة بفارق ${pointsAr(lead)}`, `${name(first.player.id)} leads by ${pointsEn(lead)}`)
            : tx('الصدارة بالتساوي!', 'Level at the top!')}
        </h1>
        <p className="text-mute mt-1">
          {left > 0
            ? tx(`انتهت الجولة ${WEEKS}، وباقي ${weeksAr(left)} على خط النهاية`, `Gameweek ${WEEKS} is done, ${weeksEn(left)} to the finish line`)
            : tx('انتهى الموسم', 'The season is over')}
        </p>
      </div>

      <RaceTrack />

      <section className="grid sm:grid-cols-3 gap-3 sm:gap-4">
        {facts.map((f) => (
          <div key={f.label} className="card flex items-center gap-4 !p-4">
            <PlayerAvatar player={getManager(f.ids[0])!.player} size="md" />
            <div className="flex-1 min-w-0">
              <div className="text-sm text-mute">{f.label}</div>
              <div className="font-bold">{f.ids.map(name).join(tx(' و', ' & '))}</div>
            </div>
            <span className={`num text-5xl ${f.tone}`}>{f.value}</span>
          </div>
        ))}
      </section>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <section className="card">
          <h2 className="title">{tx('من يأخذ الدوري؟', 'Who wins the league?')}</h2>
          <p className="text-sm text-mute mb-4">
            {tx('لعبنا بقية الموسم 4000 مرة بناءً على أداء كل لاعب حتى الآن. هذه نسبة فوزه باللقب.', 'We played out the rest of the season 4,000 times from each manager’s results so far. This is how often they won.')}
          </p>
          <ul className="space-y-3">
            {byOdds.map((m) => (
              <li key={m.player.id} className="flex items-center gap-3">
                <PlayerAvatar player={m.player} size="xs" />
                <span className="w-24 sm:w-32 text-sm font-semibold">{name(m.player.id)}</span>
                <span className="flex-1 h-3 rounded-full bg-raise overflow-hidden">
                  <span className="block h-full rounded-full bg-lime" style={{ width: `${odds[m.player.id].title}%` }} />
                </span>
                <span className="num text-xl w-12 text-end">{pct(odds[m.player.id].title)}</span>
              </li>
            ))}
          </ul>
        </section>

        <Recap />
      </div>

      <Predict />

      {chipWeeksLeft > 0 && (
        <section className="card">
          <h2 className="title">{tx('الخواص المتبقية', 'Chips still in hand')}</h2>
          <p className="text-sm text-mute mb-4">
            {currentHalf === 1
              ? tx(`خواص النصف الأول تنتهي بعد الجولة ${CHIP_DEADLINE}. باقي ${weeksAr(chipWeeksLeft)} لاستخدامها.`, `First-half chips expire after gameweek ${CHIP_DEADLINE}: ${weeksEn(chipWeeksLeft)} left to use them.`)
              : tx(`باقي ${weeksAr(chipWeeksLeft)} على نهاية الموسم.`, `${weeksEn(chipWeeksLeft)} left in the season.`)}
          </p>
          <ul className="grid sm:grid-cols-2 gap-x-8">
            {managers.map((m) => (
              <li key={m.player.id} className="flex items-center gap-3 py-2 border-b border-line">
                <span className="w-24 shrink-0 text-sm font-semibold">{name(m.player.id)}</span>
                <span className="flex flex-wrap gap-1">
                  {chipsLeft(m).length
                    ? chipsLeft(m).map((c) => <ChipTag key={c} chip={c} />)
                    : <span className="text-sm text-mute">{tx('استخدم كل خواصه', 'All used')}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card flex flex-wrap items-center justify-between gap-4">
        <p className="font-semibold">
          {tx(`متوسط الجولة ${WEEKS} كان ${Math.round(weekAvg[WEEKS - 1])} نقطة`, `Gameweek ${WEEKS} averaged ${Math.round(weekAvg[WEEKS - 1])} points`)}
        </p>
        <Link href="/weekly" className="btn-quiet">{tx('كل نتائج الجولات', 'All gameweek results')}</Link>
      </section>
    </div>
  );
}
