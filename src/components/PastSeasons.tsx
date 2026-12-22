'use client';

import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import { pastSeasons, weeksAr, weeksEn } from '@/utils/league';

/** Champions and final tables of archived seasons. */
export default function PastSeasons() {
  const { language, tx } = useLanguage();
  if (!pastSeasons.length) return null;

  return (
    <section className="card">
      <h2 className="title mb-4">{tx('المواسم السابقة', 'Past seasons')}</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...pastSeasons].reverse().map((s) => (
          <article key={s.file} className="rounded-lg bg-raise p-4">
            <h3 className="font-bold">{s.name} <span className="num">{s.season}</span></h3>
            <p className="text-xs text-mute mb-3">{tx(weeksAr(s.weeks), weeksEn(s.weeks))}</p>
            <ol className="space-y-2">
              {s.table.map((r, i) => (
                <li key={r.id} className={`flex items-center gap-2 ${i ? 'text-sm' : 'font-bold text-lg'}`}>
                  <span className={`num w-5 text-center ${i ? 'text-mute' : 'text-gold'}`}>{i + 1}</span>
                  <PlayerAvatar player={{ ...r, totalPoints: r.points }} size={i ? 'xs' : 'sm'} className={i ? '' : '!border-gold'} />
                  <span className="flex-1">{(language === 'ar' && r.nameAr) || r.name}{i === 0 && ' 🏆'}</span>
                  <span className="num text-lg">{r.points}</span>
                </li>
              ))}
            </ol>
          </article>
        ))}
      </div>
    </section>
  );
}
