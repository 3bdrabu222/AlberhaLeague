'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import { WEEKS, managers } from '@/utils/league';

const ROW = 44;

/** Table position after every gameweek. Pick a manager to light up their line. */
export default function PositionChart({ initial }: { initial?: number }) {
  const { language, tx, translatePlayerName } = useLanguage();
  const [active, setActive] = useState(initial ?? managers[0].player.id);
  const n = managers.length;
  const x = (i: number) => {
    const p = WEEKS > 1 ? (i / (WEEKS - 1)) * 96 + 2 : 50;
    return language === 'ar' ? 100 - p : p;
  };
  const y = (rank: number) => (rank - 0.5) * ROW;
  const ordered = [...managers].sort((a, b) => Number(a.player.id === active) - Number(b.player.id === active));
  const sel = managers.find((m) => m.player.id === active)!;

  return (
    <div>
      <div className="flex">
        <div className="relative flex-1 min-w-0" style={{ height: n * ROW }}>
          <svg viewBox={`0 0 100 ${n * ROW}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
            {ordered.map((m) => (
              <polyline
                key={m.player.id}
                points={m.ranks.map((r, i) => `${x(i)},${y(r)}`).join(' ')}
                fill="none"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                stroke={`rgb(var(--${m.player.id === active ? 'lime' : 'line'}))`}
                strokeWidth={m.player.id === active ? 4 : 2}
              />
            ))}
          </svg>
          {sel.ranks.map((r, i) => (
            <span
              key={i}
              title={`${tx('الجولة', 'GW')} ${i + 1}: ${r}`}
              className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime text-on-lime flex items-center justify-center font-score font-bold text-sm leading-none"
              style={{ left: `${x(i)}%`, top: y(r) }}
            >
              {r}
            </span>
          ))}
        </div>
        <div className="shrink-0 w-[7.5rem] sm:w-44 ps-2">
          {managers.map((m) => (
            <button
              key={m.player.id}
              onClick={() => setActive(m.player.id)}
              aria-pressed={m.player.id === active}
              style={{ height: ROW }}
              className={`w-full flex items-center gap-2 rounded-lg px-1 text-start text-xs sm:text-sm font-semibold ${m.player.id === active ? 'text-lime' : 'text-mute hover:text-ink'}`}
            >
              <PlayerAvatar player={m.player} size="xs" className={m.player.id === active ? '!border-lime' : ''} />
              <span className="leading-tight">{translatePlayerName(m.player.name)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex" aria-hidden>
        <div className="relative flex-1 h-6 mt-1">
          {sel.ranks.map((_, i) => (
            <span key={i} className={`absolute -translate-x-1/2 num text-xs text-mute ${i % 3 && i !== WEEKS - 1 ? 'hidden sm:inline-block' : ''}`} style={{ left: `${x(i)}%` }}>
              {i + 1}
            </span>
          ))}
        </div>
        <div className="shrink-0 w-[7.5rem] sm:w-44" />
      </div>
    </div>
  );
}
