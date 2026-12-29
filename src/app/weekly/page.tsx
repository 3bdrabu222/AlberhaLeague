'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { ChipTag, Move } from '@/components/Bits';
import { PageTitle, Score } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import WeekSquads from '@/components/WeekSquads';
import LiveBar from '@/components/LiveBar';
import Recap from '@/components/Recap';
import { WEEKS, getManager, movement, weekGrossAvg, weeks } from '@/utils/league';

export default function Weekly() {
  const { tx, translatePlayerName } = useLanguage();
  const [week, setWeek] = useState(WEEKS);
  const rows = weeks[week - 1];
  const top = Math.max(...rows.map((e) => e.gross));
  const avg = weekGrossAvg[week - 1];

  return (
    <div className="space-y-6">
      <PageTitle>{tx(`نتائج الجولة ${week}`, `Gameweek ${week} results`)}</PageTitle>

      <LiveBar note={tx('تظهر نتيجتها هنا بعد اعتمادها.', 'Results appear here once final.')} />

      <div className="grid grid-cols-8 sm:grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1.5" role="group" aria-label={tx('اختر الجولة', 'Choose gameweek')}>
        {weeks.map((_, i) => (
          <button
            key={i}
            onClick={() => setWeek(i + 1)}
            aria-pressed={week === i + 1}
            className={`h-11 rounded-lg font-score font-bold text-xl transition-colors ${week === i + 1 ? 'bg-lime text-on-lime' : 'bg-panel border border-line text-mute hover:text-ink'}`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
        <section className="card !p-0">
          <ul>
            {rows.map((e) => {
              const m = getManager(e.id)!;
              return (
                <li key={e.id} className="flex items-center gap-3 px-3 sm:px-6 py-3 border-b border-line">
                  <span className={`num text-2xl w-6 text-center ${e.rank === 1 ? 'text-gold' : 'text-mute'}`}>{e.rank}</span>
                  <PlayerAvatar player={m.player} />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <Link href={`/player/${e.id}`} className="font-bold text-sm sm:text-base hover:text-lime">{translatePlayerName(m.player.name)}</Link>
                      {e.chip && <ChipTag chip={e.chip} />}
                      {e.cost > 0 && (
                        <span className="text-xs text-down">
                          {tx(`خصم ${e.cost} من المجموع`, `-${e.cost} off the total`)}
                        </span>
                      )}
                    </div>
                    <div className="h-2 rounded-full bg-raise overflow-hidden">
                      <div data-bar className={`h-full rounded-full transition-[width] duration-500 ${e.gross >= avg ? 'bg-lime' : 'bg-mute'}`} style={{ width: `${Math.max(0, (e.gross / top) * 100)}%` }} />
                    </div>
                  </div>
                  <span className="w-8 text-center">{week > 1 && <Move by={movement(m, week)} />}</span>
                  <span className="num text-3xl w-12 text-end"><Score value={e.gross} /></span>
                </li>
              );
            })}
          </ul>
          <p className="px-3 sm:px-6 py-3 text-xs text-mute">
            {tx(`متوسط الجولة ${avg.toFixed(1)}. الأشرطة المضيئة فوق المتوسط، والسهم يبين التغير في الترتيب العام. ترتيب الجولة بعد خصم الانتقالات.`, `Average ${avg.toFixed(1)}. Bright bars beat it; arrows show movement in the overall table. The gameweek order is after transfer hits.`)}
          </p>
        </section>
        <Recap week={week} />
      </div>

      <WeekSquads week={week} />
    </div>
  );
}
