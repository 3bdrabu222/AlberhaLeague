'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import PaperPicture from '@/components/PaperPicture';
import PlayerAvatar from '@/components/PlayerAvatar';
import { WEEKS, getManager, league } from '@/utils/league';
import { issue } from '@/utils/paper';

/* Salmon paper like the old sports dailies. The page keeps its own colours in both themes. */

export default function Paper() {
  const { tx, translatePlayerName } = useLanguage();
  const [week, setWeek] = useState(WEEKS);
  const paper = issue(week);
  const { lead } = paper;
  const label = 'text-sm font-bold text-[#A61E17]';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button onClick={() => setWeek(week - 1)} disabled={week <= 1} className="btn-quiet disabled:opacity-40">{tx('العدد السابق', 'Previous issue')}</button>
          <button onClick={() => setWeek(week + 1)} disabled={week >= WEEKS} className="btn-quiet disabled:opacity-40">{tx('التالي', 'Next')}</button>
        </div>
        <PaperPicture issue={paper} />
      </div>

      <article className="bg-[#F8DFD2] text-[#1E1210] p-4 sm:p-8 rounded-sm">
        <header className="text-center">
          <h1 className="font-display leading-none text-6xl sm:text-8xl">{tx('جريدة الدوري', 'The League Times')}</h1>
          <div className="mt-3 sm:mt-6 border-t-4 border-b border-[#1E1210] py-1.5 flex justify-between gap-2 text-xs sm:text-sm font-bold">
            <span>{tx(`العدد ${week}`, `Issue ${week}`)}</span>
            <span className="hidden sm:block">{league.name}</span>
            <span>{tx('الثمن: 4 نقاط خصم', 'Price: a 4-point hit')}</span>
          </div>
        </header>

        <section className="pt-5 pb-6">
          <p className={label}>{tx(...lead.label)}</p>
          <h2 className="mt-2 font-display text-4xl sm:text-6xl leading-[1.05] sm:leading-[1.05] text-balance">{tx(...lead.headline)}</h2>
          <div className="mt-4 grid sm:grid-cols-[1fr_20rem] gap-5">
            <Link href={`/player/${lead.id}`} aria-label={translatePlayerName(getManager(lead.id)!.player.name)} className="sm:order-2 block">
              <PlayerAvatar key={lead.id} player={getManager(lead.id)!.player} className="!w-full !h-auto aspect-square !rounded-none !border-[#1E1210] !bg-[#EBC6B5] grayscale contrast-[1.15] text-8xl" />
            </Link>
            <div>
              <p className="text-lg sm:text-xl leading-8 sm:leading-9">{tx(...lead.body)}</p>
              <div className="mt-5 border-t border-[#1E1210] pt-3">
                <h3 className={label}>{tx('حالة الطقس', 'Weather')}</h3>
                <p>{tx(...paper.weather)}</p>
              </div>
            </div>
          </div>
        </section>

        {paper.stories.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-x-10 border-t-4 border-[#1E1210]">
            {paper.stories.map((s) => (
              <section key={s.headline[0]} className="py-4 border-b border-[#1E1210]">
                <p className={label}>{tx(...s.label)}</p>
                <h3 className="mt-1 font-display text-2xl sm:text-3xl leading-tight text-balance">{tx(...s.headline)}</h3>
                <p className="mt-1 text-[#6A4A41]">{tx(...s.body)}</p>
              </section>
            ))}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-x-10 gap-y-6 pt-5">
          <section>
            <h3 className="font-display text-3xl">{tx('الترتيب', 'Table')}</h3>
            <ol>
              {paper.table.map((r) => (
                <li key={r.id} className="flex items-baseline gap-3 py-1 border-b border-[#1E1210]/20">
                  <span className="num text-xl w-5 text-[#A61E17]">{r.rank}</span>
                  <span className="flex-1 font-semibold">{translatePlayerName(getManager(r.id)!.player.name)}</span>
                  <span className="num text-sm text-[#6A4A41]" aria-label={tx('نقاط الجولة', 'Gameweek points')}>+{r.points}</span>
                  <span className="num text-xl w-12 text-end">{r.total}</span>
                </li>
              ))}
            </ol>
          </section>
          {paper.ads.length > 0 && (
            <section>
              <h3 className="font-display text-3xl">{tx('إعلانات مبوبة', 'Small ads')}</h3>
              <ul className="space-y-2 mt-1">
                {paper.ads.map((ad) => <li key={ad[0]} className="border border-[#1E1210] p-3 text-sm leading-6">{tx(...ad)}</li>)}
              </ul>
            </section>
          )}
        </div>
      </article>

      <p className="text-sm text-mute">{tx('الأرقام حقيقية، والعناوين للمزاح. عدد جديد يصدر وحده بعد كل جولة.', 'The numbers are real, the headlines are jokes. A new issue comes out by itself after every gameweek.')}</p>
    </div>
  );
}
