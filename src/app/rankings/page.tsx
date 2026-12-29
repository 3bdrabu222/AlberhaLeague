'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLive } from '@/contexts/LiveContext';
import LiveBar from '@/components/LiveBar';
import { Move } from '@/components/Bits';
import { PageTitle, Score } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import PastSeasons from '@/components/PastSeasons';
import PositionChart from '@/components/PositionChart';
import { WEEKS, managers, movement } from '@/utils/league';

const formTone = (rank: number) =>
  rank === 1 ? 'bg-lime text-on-lime' : rank <= 3 ? 'bg-raise text-ink' : 'text-mute';

export default function Rankings() {
  const { tx, translatePlayerName, translateTeamName } = useLanguage();
  const { data, table } = useLive();
  // The table right now during a gameweek, the saved one otherwise.
  const rows = table ?? managers.map((m) => ({ m, points: m.entries[WEEKS - 1]?.net, cost: m.entries[WEEKS - 1]?.cost ?? 0, total: m.total, gap: m.gap, rank: m.ranks[WEEKS - 1], move: movement(m) }));
  const th = 'py-3 px-2 text-xs sm:text-sm font-semibold text-mute';

  return (
    <div className="space-y-6">
      <PageTitle>{table ? tx('الترتيب الآن', 'Table right now') : tx(`الترتيب بعد الجولة ${WEEKS}`, `Table after gameweek ${WEEKS}`)}</PageTitle>

      <LiveBar />

      <section className="card !p-0 overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-line">
            <tr>
              <th className={`${th} w-14`}>#</th>
              <th className={`${th} text-start`}>{tx('اللاعب', 'Manager')}</th>
              <th className={`${th} hidden md:table-cell`}>{tx('مركزه في آخر 5 جولات', 'Finish in last 5 weeks')}</th>
              <th className={th}>{table ? tx(`الجولة ${data?.week}`, `GW ${data?.week}`) : tx('الجولة', 'GW')}</th>
              <th className={`${th} hidden sm:table-cell`}>{tx('الفارق', 'Gap')}</th>
              <th className={th}>{tx('المجموع', 'Total')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ m, points, cost, total, gap, rank, move }) => {
              return (
                <tr key={m.player.id} className="border-b border-line last:border-0 hover:bg-raise/50">
                  <td className="text-center px-2">
                    <div className={`num text-3xl leading-none ${rank === 1 ? 'text-gold' : ''}`}>{rank}</div>
                    <div className="leading-tight"><Move by={move} /></div>
                  </td>
                  <td className="py-3 px-2">
                    <Link href={`/player/${m.player.id}`} className="flex items-center gap-3 hover:text-lime">
                      <PlayerAvatar player={m.player} />
                      <span>
                        <span className="block font-bold text-sm sm:text-base">{translatePlayerName(m.player.name)}</span>
                        <span className="block text-xs text-mute">{m.player.teamName && translateTeamName(m.player.teamName)}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="hidden md:table-cell">
                    <div className="flex justify-center gap-1">
                      {m.entries.slice(-5).map((e, i) => (
                        <span key={i} className={`w-8 h-8 rounded-md flex items-center justify-center font-score font-bold text-lg ${e ? formTone(e.rank) : ''}`}>
                          {e?.rank ?? '–'}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="text-center px-2"><span className="num text-xl">{points === undefined ? '–' : points + cost}</span>{cost > 0 && <span className="block text-xs text-down whitespace-nowrap">{tx(`خصم ${cost}`, `hit -${cost}`)}</span>}</td>
                  <td className="text-center px-2 hidden sm:table-cell"><span className="num text-xl text-mute">{gap ? `-${gap}` : '–'}</span></td>
                  <td className="text-center px-2"><span className="num text-3xl text-lime"><Score value={total} from={total - (points ?? 0)} /></span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2 className="title">{tx('رحلة كل لاعب في الترتيب', 'Every climb and fall')}</h2>
        <p className="text-sm text-mute mb-4">{tx('اختر لاعباً لترى مركزه بعد كل جولة.', 'Pick a manager to follow their position after each gameweek.')}</p>
        <PositionChart />
      </section>

      <PastSeasons />
    </div>
  );
}
