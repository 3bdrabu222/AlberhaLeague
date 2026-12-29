'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLive } from '@/contexts/LiveContext';
import { Score } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import { WEEKS, managers } from '@/utils/league';

const leaderAt = (w: number) => Math.max(...managers.map((m) => m.cum[w - 1]));
const maxGap = Math.max(
  ...Array.from({ length: WEEKS }, (_, i) => leaderAt(i + 1) - Math.min(...managers.map((m) => m.cum[i])))
);

/** Seven lanes; distance from the finish line is the points gap to the leader. */
export default function RaceTrack() {
  const { tx, translatePlayerName } = useLanguage();
  const { data, table } = useLive();
  // While a gameweek is running the race gets one more stop: right now.
  const end = table ? WEEKS + 1 : WEEKS;
  const [chosen, setWeek] = useState<number | null>(null); // null follows the latest
  const week = Math.min(chosen ?? end, end);
  const now = table && week === end ? table : null;
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (week >= end) {
      setPlaying(false);
      setWeek(null);
      return;
    }
    const id = setTimeout(() => setWeek(week + 1), 800);
    return () => clearTimeout(id);
  }, [playing, week, end]);

  const toggle = () => {
    if (!playing && week >= end) setWeek(1);
    setPlaying(!playing);
  };
  const scale = Math.max(50, Math.ceil(Math.max(maxGap, ...(table ?? []).map((r) => r.gap)) / 50) * 50);
  const marks = Array.from({ length: scale / 50 }, (_, i) => (i + 1) * 50);
  const lanes = (table ? table.map((r) => r.m) : managers).map((m) => {
    const live = now?.find((r) => r.m === m);
    return live
      ? { m, total: live.total, before: m.total, gap: live.gap, rank: live.rank }
      : { m, total: m.cum[week - 1], before: m.cum[week - 2] ?? 0, gap: leaderAt(week) - m.cum[week - 1], rank: m.ranks[week - 1] };
  });

  return (
    <section className="card !p-0 overflow-hidden" aria-label={tx('مضمار السباق', 'Race track')}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-6">
        <button onClick={toggle} className="btn-lime">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
            <path d={playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 4l14 8-14 8z'} />
          </svg>
          {playing ? tx('إيقاف', 'Pause') : tx('شغّل السباق', 'Play the race')}
        </button>
        <input
          type="range"
          min={1}
          max={end}
          value={week}
          onChange={(e) => {
            setPlaying(false);
            const picked = Number(e.target.value);
            setWeek(picked === end ? null : picked);
          }}
          className="flex-1 min-w-[120px] h-11"
          aria-label={tx('اختر الجولة', 'Choose gameweek')}
        />
        <span className="font-display text-2xl whitespace-nowrap">
          {tx('الجولة', 'GW')} <span className="num text-3xl text-lime w-8 text-center">{now ? data?.week : week}</span>
          {now && <span className="ms-2 font-sans text-sm font-bold text-down">{tx('الآن', 'now')}</span>}
        </span>
      </div>

      <div className="border-t border-line">
        {lanes.map(({ m, total, before, gap, rank }) => {
          return (
            <Link
              key={m.player.id}
              href={`/player/${m.player.id}`}
              className="flex items-stretch h-14 border-b border-line last:border-0 group"
            >
              <span className="w-[6.5rem] sm:w-44 shrink-0 flex items-center gap-2 ps-3 sm:ps-6 pe-1 text-xs sm:text-base font-semibold group-hover:text-lime">
                <span className={`num text-lg sm:text-xl w-4 text-center ${rank === 1 ? 'text-gold' : 'text-mute'}`}>{rank}</span>
                <span className="leading-tight">{translatePlayerName(m.player.name)}</span>
              </span>
              <span className="relative flex-1 bg-raise/50">
                {marks.map((g) => (
                  <span key={g} className="absolute inset-y-0 border-s border-dashed border-line" style={{ insetInlineStart: `calc(${1 - g / scale} * (100% - 40px) + 20px)` }} />
                ))}
                <span
                  className="absolute top-1/2 -translate-y-1/2 transition-[inset-inline-start] duration-700 ease-out"
                  style={{ insetInlineStart: `calc(${1 - gap / scale} * (100% - 40px))` }}
                >
                  <PlayerAvatar player={m.player} className={rank === 1 ? '!border-lime' : ''} />
                </span>
              </span>
              {/* Finish line */}
              <span
                aria-hidden
                className="w-2 shrink-0"
                style={{ background: 'conic-gradient(rgb(var(--ink)) 25%, rgb(var(--ground)) 0 50%, rgb(var(--ink)) 0 75%, rgb(var(--ground)) 0) 0 0 / 8px 8px' }}
              />
              <span className="w-14 sm:w-20 shrink-0 flex flex-col items-center justify-center leading-none">
                <span className="num text-xl sm:text-2xl"><Score value={total} from={before} /></span>
                {gap > 0 && <span className="num text-sm text-mute">-{gap}</span>}
              </span>
            </Link>
          );
        })}
      </div>
      <p className="px-4 sm:px-6 py-3 text-xs text-mute border-t border-line">
        {tx('المسافة عن خط النهاية هي فارق النقاط عن المتصدر، وكل خط متقطع يساوي 50 نقطة.', 'Distance from the line is the gap to the leader. Each dashed line is 50 points.')}
      </p>
    </section>
  );
}
