'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import { Move } from '@/components/Bits';
import { Manager, WEEKS, managers } from '@/utils/league';

const played = (m: Manager) => m.entries.flatMap((e) => (e ? [e] : []));

/** The table replayed under different rules. */
export default function WhatIf() {
  const { tx, translatePlayerName } = useLanguage();
  const modes: { label: string; score: (m: Manager) => number }[] = [
    { label: tx('بدون خصم الانتقالات', 'No transfer hits'), score: (m) => m.total + m.hits },
    { label: tx('بدون جولات الخواص', 'No chip weeks'), score: (m) => played(m).reduce((s, e) => s + (e.chip ? 0 : e.net), 0) },
    { label: tx('بدون أفضل جولة', 'Without best week'), score: (m) => m.total - m.best },
    { label: tx('آخر 8 جولات فقط', 'Last 8 weeks only'), score: (m) => m.entries.slice(-8).reduce((s, e) => s + (e?.net ?? 0), 0) },
  ];
  const [mode, setMode] = useState(0);
  const table = managers.map((m) => ({ m, points: modes[mode].score(m) })).sort((a, b) => b.points - a.points);

  return (
    <section className="card">
      <h2 className="title">{tx('ماذا لو؟', 'What if?')}</h2>
      <p className="text-sm text-mute mb-4">{tx('غيّر القاعدة وشاهد كيف كان سيصبح الترتيب. السهم مقارنة بالترتيب الحقيقي.', 'Change the rule and see the table it would give. Arrows compare with the real one.')}</p>
      <div className="flex flex-wrap gap-2 mb-4">
        {modes.map((o, i) => (
          <button key={i} onClick={() => setMode(i)} aria-pressed={mode === i} className={mode === i ? 'btn-lime' : 'btn-quiet'}>{o.label}</button>
        ))}
      </div>
      <ol>
        {table.map(({ m, points }) => {
          const rank = 1 + table.filter((r) => r.points > points).length;
          return (
            <li key={m.player.id} className="flex items-center gap-3 py-2 border-b border-line last:border-0">
              <span className="num text-xl w-5 text-center text-mute">{rank}</span>
              <span className="w-8 text-center"><Move by={m.ranks[WEEKS - 1] - rank} /></span>
              <PlayerAvatar player={m.player} size="xs" />
              <span className="flex-1 font-semibold text-sm sm:text-base">{translatePlayerName(m.player.name)}</span>
              <span className="num text-2xl">{points}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
