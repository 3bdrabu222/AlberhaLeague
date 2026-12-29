'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { ChipTag } from '@/components/Bits';
import { PageTitle } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import WhatIf from '@/components/WhatIf';
import { squadSeason } from '@/utils/squads';
import { Manager, chipPlays, getManager, managers, odds, pct, weekAvg, weeks } from '@/utils/league';

const signed = (n: number) => `${Math.round(n) > 0 ? '+' : ''}${Math.round(n)}`;

/** Shade by distance from that week's average, so easy weeks don't flatter anyone. */
const heat = (d: number) => {
  const strength = Math.min(1, Math.abs(d) / 25) * 0.75;
  return { backgroundColor: `rgb(var(--${d >= 0 ? 'up' : 'down'}) / ${strength.toFixed(2)})` };
};

export default function Stats() {
  const { tx, translatePlayerName } = useLanguage();
  const name = (m: Manager) => translatePlayerName(m.player.name);
  const th = 'py-3 px-3 text-xs sm:text-sm font-semibold text-mute whitespace-nowrap';
  const td = 'px-3 py-2 text-center';

  return (
    <div className="space-y-6">
      <PageTitle>{tx('الأرقام', 'The numbers')}</PageTitle>

      <section className="card">
        <h2 className="title">{tx('خريطة الموسم', 'Season heat map')}</h2>
        <p className="text-sm text-mute mb-4">
          {tx('نقاط كل جولة بعد الخصم. الأخضر فوق متوسط الجولة والأحمر تحته، وكلما غمق اللون زاد الفارق.', 'Points after hits. Green beat that week’s average, red fell short; stronger colour means a bigger gap.')}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-[2px]">
            <thead>
              <tr>
                <td />
                {weeks.map((_, i) => <th key={i} className="num !table-cell text-sm text-mute text-center">{i + 1}</th>)}
              </tr>
            </thead>
            <tbody>
              {managers.map((m) => (
                <tr key={m.player.id}>
                  <th className="sticky start-0 bg-panel text-start text-xs sm:text-sm font-semibold pe-2 min-w-[5.5rem] z-10">{name(m)}</th>
                  {m.entries.map((e, i) => (
                    <td key={i} style={e ? heat(e.net - weekAvg[i]) : undefined} className="h-10 min-w-[2.25rem] rounded text-center font-score font-semibold text-lg">
                      {e ? e.net : '–'}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <th className="sticky start-0 bg-panel text-start text-xs sm:text-sm text-mute font-semibold z-10">{tx('المتوسط', 'Average')}</th>
                {weekAvg.map((a, i) => <td key={i} className="h-10 text-center font-score text-lg text-mute">{Math.round(a)}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <WhatIf />

      <section className="card !p-0 overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-line">
            <tr>
              <th className={`${th} text-start`}>{tx('اللاعب', 'Manager')}</th>
              <th className={th}>{tx('المتوسط', 'Average')}</th>
              <th className={th}>{tx('آخر 5', 'Last 5')}</th>
              <th className={th}>{tx('الأعلى', 'Best')}</th>
              <th className={th}>{tx('الأدنى', 'Worst')}</th>
              <th className={th}>{tx('فوز', 'Wins')}</th>
              <th className={th}>{tx('الأخير', 'Last')}</th>
              <th className={th}>{tx('خصومات', 'Hits')}</th>
              <th className={th}>{tx('فرصة اللقب', 'Title odds')}</th>
              <th className={th}>{tx('خطر المركز الأخير', 'Last-place risk')}</th>
            </tr>
          </thead>
          <tbody>
            {managers.map((m) => (
              <tr key={m.player.id} className="border-b border-line last:border-0">
                <td className="px-3 py-2">
                  <Link href={`/player/${m.player.id}`} className="flex items-center gap-2 font-semibold text-sm whitespace-nowrap hover:text-lime">
                    <PlayerAvatar player={m.player} size="xs" />{name(m)}
                  </Link>
                </td>
                {[
                  m.avg.toFixed(1), m.form.toFixed(1), m.best, m.worst, m.wins, m.spoons,
                  m.hits ? `-${m.hits}` : 0, pct(odds[m.player.id].title), pct(odds[m.player.id].last),
                ].map((v, i) => <td key={i} className={td}><span className="num text-xl">{v}</span></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2 className="title">{tx('الكباتن والدكة', 'Captains and benches')}</h2>
        <p className="text-sm text-mute mb-4">{tx('نقاط الكابتن بعد المضاعفة، والنقاط الضائعة على الدكة طوال الموسم.', 'Captain points after the multiplier, and points left on the bench all season.')}</p>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line">
              <tr>
                <th className={`${th} text-start`}>{tx('اللاعب', 'Manager')}</th>
                <th className={th}>{tx('نقاط الكابتن', 'Captain points')}</th>
                <th className={th}>{tx('ضاع على الدكة', 'Left on bench')}</th>
                <th className={th}>{tx('كابتنه المفضل', 'Go-to captain')}</th>
                <th className={th}>{tx('أفضل كابتن', 'Best captain')}</th>
              </tr>
            </thead>
            <tbody>
              {[...squadSeason].sort((a, b) => b.captainPoints - a.captainPoints).map((s) => (
                <tr key={s.id} className="border-b border-line last:border-0 text-sm">
                  <td className="px-3 py-2 font-semibold whitespace-nowrap">{name(getManager(s.id)!)}</td>
                  <td className={td}><span className="num text-xl text-lime">{s.captainPoints}</span></td>
                  <td className={td}><span className="num text-xl text-down">{s.benchPoints}</span></td>
                  <td className={`${td} whitespace-nowrap`}>{s.favourite && <>{s.favourite.name} <span className="num text-mute">×{s.favourite.times}</span></>}</td>
                  <td className={`${td} whitespace-nowrap`}>{s.bestCaptain && <>{s.bestCaptain.name} <span className="num text-lg">{s.bestCaptain.points}</span> <span className="text-mute">{tx('ج', 'GW')}{s.bestCaptain.week}</span></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="title">{tx('من استفاد من خواصه؟', 'Whose chips paid off?')}</h2>
        <p className="text-sm text-mute mb-4">{tx('نقاط جولة الخاصية مقارنة بمتوسط الجولة نفسها.', 'Points in the chip week against that week’s average.')}</p>
        <ol className="grid md:grid-cols-2 gap-x-8">
          {chipPlays.map((c) => {
            const m = getManager(c.id)!;
            return (
              <li key={`${c.id}-${c.week}`} className="flex items-center gap-2 py-2 border-b border-line text-sm">
                <PlayerAvatar player={m.player} size="xs" />
                <span className="flex-1 font-semibold">{name(m)}</span>
                <ChipTag chip={c.chip} />
                <span className="text-mute whitespace-nowrap">{tx('ج', 'GW')}{c.week}</span>
                <span className={`num text-xl w-10 text-end ${c.gain >= 0 ? 'text-up' : 'text-down'}`}>{signed(c.gain)}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
