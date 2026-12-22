'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import { Award, awards } from '@/utils/awards';
import { WEEKS, getManager, stages } from '@/utils/league';

export default function Awards() {
  const { tx, translatePlayerName } = useLanguage();
  const name = (id: number) => translatePlayerName(getManager(id)!.player.name);

  const grid = (list: Award[]) => (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
      {list.map((a) => (
        <article key={a.key} className="card !p-4 flex flex-col gap-3">
          <h3 className="font-display text-xl"><span aria-hidden>{a.icon}</span> {tx(...a.title)}</h3>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-2 min-w-0">
              {a.ids.map((id) => (
                <Link key={id} href={`/player/${id}`} className="flex items-center gap-2 font-bold hover:text-lime">
                  <PlayerAvatar player={getManager(id)!.player} />
                  {name(id)}
                </Link>
              ))}
            </div>
            <span className={`num text-5xl ${a.shame ? 'text-down' : 'text-lime'}`}>{a.value}</span>
          </div>
          <p className="text-sm text-mute mt-auto">{tx(...a.detail)}</p>
        </article>
      ))}
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="title-page">{tx('ألقاب الموسم', 'Season awards')}</h1>
        <p className="text-mute mt-1">{tx(`محسوبة حتى الجولة ${WEEKS}، وتنتقل من لاعب لآخر مع كل جولة جديدة.`, `Counted to gameweek ${WEEKS}. They change hands with every new gameweek.`)}</p>
      </div>

      <section className="space-y-4">
        <h2 className="title">{tx('منصة الشرف', 'Hall of fame')}</h2>
        {grid(awards.filter((a) => !a.shame))}
      </section>

      <section className="space-y-4">
        <h2 className="title">{tx('منصة الطقطقة', 'Hall of shame')}</h2>
        {grid(awards.filter((a) => a.shame))}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="title">{tx('أبطال المراحل', 'Stage champions')}</h2>
          <p className="text-sm text-mute">{tx('كل 4 جولات دوري مصغر يبدأ من الصفر.', 'Every 4 gameweeks is a mini league that starts from zero.')}</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[...stages].reverse().map((s) => (
            <article key={s.from} className={`card !p-4 ${s.done ? '' : '!border-lime'}`}>
              <h3 className="text-sm text-mute mb-3">
                {tx(`الجولات ${s.from} إلى ${s.to}`, `Gameweeks ${s.from} to ${s.to}`)}
                {!s.done && <span className="text-lime"> {tx('(جارية)', '(live)')}</span>}
              </h3>
              <ol className="space-y-2">
                {s.table.slice(0, 3).map((r, i) => (
                  <li key={r.m.player.id} className={`flex items-center gap-2 ${i ? 'text-sm text-mute' : 'font-bold'}`}>
                    <PlayerAvatar player={r.m.player} size={i ? 'xs' : 'sm'} className={i ? '' : '!border-gold'} />
                    <span className="flex-1">{name(r.m.player.id)}</span>
                    <span className={`num ${i ? 'text-lg' : 'text-3xl text-gold'}`}>{r.points}</span>
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
