'use client';

import { useLanguage } from '@/contexts/LanguageContext';
import { ChipTag } from '@/components/Bits';
import { getManager } from '@/utils/league';
import { Pick, getSquad, isFinal } from '@/utils/squads';

/** [shirt, sleeves] per club. */
const KIT: Record<string, [string, string]> = {
  ARS: ['#E3131B', '#FFFFFF'], AVL: ['#7A1F3D', '#94C5EC'], BHA: ['#0A57B5', '#FFFFFF'], BOU: ['#C8102E', '#111111'],
  BRE: ['#D9101E', '#FFFFFF'], CHE: ['#0A3C9C', '#0A3C9C'], COV: ['#7CC0EE', '#7CC0EE'], CRY: ['#1B458F', '#C4122E'],
  EVE: ['#0B3FA0', '#0B3FA0'], FUL: ['#F4F4F4', '#111111'], HUL: ['#F5A12D', '#111111'], IPS: ['#1D50B0', '#FFFFFF'],
  LEE: ['#F4F4F4', '#F2C80F'], LIV: ['#BF1020', '#BF1020'], MCI: ['#74B8E8', '#74B8E8'], MUN: ['#D3121F', '#111111'],
  NEW: ['#1A1A1A', '#F4F4F4'], NFO: ['#D30E1C', '#D30E1C'], SUN: ['#E31B23', '#F4F4F4'], TOT: ['#F4F4F4', '#132257'],
};

function Shirt({ club }: { club: string }) {
  const [body, sleeve] = KIT[club] ?? ['#9AA5A0', '#9AA5A0'];
  return (
    <svg viewBox="0 0 40 36" className="w-9 h-8 sm:w-12 sm:h-11" aria-hidden stroke="rgb(0 0 0 / .35)" strokeWidth="1" strokeLinejoin="round">
      <path d="M12 3L2 10l5 8 5-3zM28 3l10 7-5 8-5-3z" fill={sleeve} />
      <path d="M12 3c3 4 13 4 16 0l1 12v19H11V15z" fill={body} />
    </svg>
  );
}

function PlayerCard({ p, bench }: { p: Pick; bench?: boolean }) {
  const { tx } = useLanguage();
  const points = p.points * Math.max(1, p.mult);
  return (
    <div className="flex-1 min-w-0 max-w-[5.5rem] flex flex-col items-center">
      <div className="relative">
        <Shirt club={p.club} />
        {p.role && (
          <span
            className={`absolute -top-1 -end-2 w-5 h-5 rounded-full flex items-center justify-center font-score font-bold text-sm ${p.role === 'C' ? 'bg-[#FFC83D] text-black' : 'bg-white text-black'}`}
            title={p.role === 'C' ? tx('الكابتن', 'Captain') : tx('نائب الكابتن', 'Vice-captain')}
          >
            {p.role}
          </span>
        )}
        {p.cameOn && !bench && (
          <span className="absolute -top-1 -start-2 w-5 h-5 rounded-full bg-[#5EE28A] text-black flex items-center justify-center text-xs font-bold" title={tx('دخل بديلاً تلقائياً', 'Automatic substitute')}>⇄</span>
        )}
      </div>
      <span dir="ltr" className="w-full truncate rounded-t bg-black/70 text-white text-center text-[10px] sm:text-xs font-semibold px-1 py-0.5 mt-1">{p.name}</span>
      <span className={`num !block w-full rounded-b text-center text-base leading-5 ${bench ? 'bg-white/20 text-white' : 'bg-white text-black'}`}>{points}</span>
    </div>
  );
}

/** One manager's lineup for a gameweek, drawn on a pitch. */
export default function SquadView({ managerId, week }: { managerId: number; week: number }) {
  const { tx } = useLanguage();
  const squad = getSquad(managerId, week);

  if (!squad) {
    return (
      <p className="rounded-lg bg-raise p-6 text-center text-mute">
        {tx(`لا توجد تشكيلة لهذا اللاعب في الجولة ${week}.`, `No lineup for this manager in gameweek ${week}.`)}
      </p>
    );
  }

  const chip = getManager(managerId)?.entries[week - 1]?.chip;
  const lines = [1, 2, 3, 4].map((pos) => squad.starters.filter((p) => p.pos === pos));
  return (
    <div>
      <div className="rounded-xl overflow-hidden" style={{ background: 'repeating-linear-gradient(#17653A 0 56px, #145A33 56px 112px)' }}>
        <div className="relative px-2 py-4 space-y-4">
          <div aria-hidden className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-16 border-2 border-t-0 border-white/25" />
          <div aria-hidden className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-32 h-32 rounded-full border-2 border-white/25" />
          {chip && (
            <div className="absolute top-3 start-3 z-10 !mt-0 rounded-md shadow-lg ring-2 ring-[#FFC83D]">
              <ChipTag chip={chip} />
            </div>
          )}
          {lines.map((line, i) => (
            <div key={i} className="relative flex justify-center gap-1 sm:gap-4">
              {line.map((p) => <PlayerCard key={p.id} p={p} />)}
            </div>
          ))}
        </div>
        <div className="relative bg-black/50 px-2 py-3">
          <p className="text-center text-xs text-white/80 mb-2">
            {tx('الدكة', 'Bench')} <span className="num text-sm">{squad.benchPoints}</span>
          </p>
          <div className="flex justify-center gap-1 sm:gap-4">
            {squad.bench.map((p) => <PlayerCard key={p.id} p={p} bench={p.mult === 0} />)}
          </div>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-mute">
        <span>{tx('قيمة الفريق', 'Team value')} <span className="num text-base text-ink">£{squad.value.toFixed(1)}m</span></span>
        <span>{tx('الترتيب العالمي', 'World rank')} <span className="num text-base text-ink">{squad.rank.toLocaleString('en-US')}</span></span>
        {!isFinal(week) && <span className="text-gold">{tx('نقاط الجولة غير نهائية بعد', 'Points not final yet')}</span>}
      </p>
    </div>
  );
}
