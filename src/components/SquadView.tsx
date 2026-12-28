'use client';

import { useId } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { ChipTag } from '@/components/Bits';
import { getManager, weekGrossAvg, weeks } from '@/utils/league';
import { Pick, getSquad, isFinal } from '@/utils/squads';

interface Kit { body: string; sleeve: string; trim: string; stripe?: string }

const KIT: Record<string, Kit> = {
  ARS: { body: '#E3131B', sleeve: '#FFFFFF', trim: '#FFFFFF' },
  AVL: { body: '#6E1A37', sleeve: '#94C5EC', trim: '#94C5EC' },
  BHA: { body: '#0F63C4', sleeve: '#0F63C4', trim: '#FFFFFF', stripe: '#FFFFFF' },
  BOU: { body: '#C8102E', sleeve: '#C8102E', trim: '#111111', stripe: '#111111' },
  BRE: { body: '#D9101E', sleeve: '#D9101E', trim: '#111111', stripe: '#FFFFFF' },
  CHE: { body: '#1A47B8', sleeve: '#1A47B8', trim: '#FFFFFF' },
  COV: { body: '#7CC0EE', sleeve: '#7CC0EE', trim: '#17324D' },
  CRY: { body: '#1B458F', sleeve: '#1B458F', trim: '#C4122E', stripe: '#C4122E' },
  EVE: { body: '#0B3FA0', sleeve: '#0B3FA0', trim: '#FFFFFF' },
  FUL: { body: '#F7F7F7', sleeve: '#F7F7F7', trim: '#111111' },
  HUL: { body: '#F5A12D', sleeve: '#F5A12D', trim: '#111111', stripe: '#111111' },
  IPS: { body: '#1D50B0', sleeve: '#FFFFFF', trim: '#FFFFFF' },
  LEE: { body: '#F7F7F7', sleeve: '#F7F7F7', trim: '#E5B800' },
  LIV: { body: '#C8102E', sleeve: '#C8102E', trim: '#FFFFFF' },
  MCI: { body: '#8CC8F0', sleeve: '#8CC8F0', trim: '#FFFFFF' },
  MUN: { body: '#D3121F', sleeve: '#D3121F', trim: '#111111' },
  NEW: { body: '#F4F4F4', sleeve: '#F4F4F4', trim: '#111111', stripe: '#151515' },
  NFO: { body: '#D30E1C', sleeve: '#D30E1C', trim: '#FFFFFF' },
  SUN: { body: '#E31B23', sleeve: '#E31B23', trim: '#111111', stripe: '#F4F4F4' },
  TOT: { body: '#F7F7F7', sleeve: '#F7F7F7', trim: '#132257' },
  // Clubs that may come up in later seasons
  BUR: { body: '#6C1D45', sleeve: '#99D6EA', trim: '#99D6EA' },
  WHU: { body: '#7A263A', sleeve: '#8CC8F0', trim: '#FFFFFF' },
  WOL: { body: '#FDB913', sleeve: '#FDB913', trim: '#231F20' },
  LEI: { body: '#0B4EA2', sleeve: '#0B4EA2', trim: '#FFFFFF' },
  SOU: { body: '#D71920', sleeve: '#D71920', trim: '#111111', stripe: '#FFFFFF' },
  SHU: { body: '#EE2737', sleeve: '#EE2737', trim: '#111111', stripe: '#FFFFFF' },
  MID: { body: '#D71920', sleeve: '#D71920', trim: '#FFFFFF' },
  WBA: { body: '#122F67', sleeve: '#122F67', trim: '#FFFFFF', stripe: '#FFFFFF' },
  NOR: { body: '#FFF200', sleeve: '#FFF200', trim: '#00A650' },
  WAT: { body: '#FBEE23', sleeve: '#FBEE23', trim: '#111111' },
  SWA: { body: '#F7F7F7', sleeve: '#F7F7F7', trim: '#111111' },
  STK: { body: '#E03A3E', sleeve: '#E03A3E', trim: '#1B449C', stripe: '#FFFFFF' },
  BIR: { body: '#1C3F94', sleeve: '#1C3F94', trim: '#FFFFFF' },
  DER: { body: '#F7F7F7', sleeve: '#F7F7F7', trim: '#111111' },
  WRE: { body: '#D0202E', sleeve: '#D0202E', trim: '#FFFFFF' },
  MIL: { body: '#1D2A6B', sleeve: '#1D2A6B', trim: '#FFFFFF' },
};
const KEEPER: Kit = { body: '#F58A3C', sleeve: '#F58A3C', trim: '#2B1608' };
const UNKNOWN: Kit = { body: '#9AA5A0', sleeve: '#9AA5A0', trim: '#FFFFFF' };

/** Club-coloured shirt; keepers get their own long-sleeved kit. */
export function Shirt({ club, keeper }: { club: string; keeper: boolean }) {
  const id = useId().replace(/:/g, '');
  const kit = keeper ? KEEPER : KIT[club] ?? UNKNOWN;
  const cuff = keeper ? 84 : 47;
  const body = 'M37 9 Q50 22 63 9 L73 14 L75 40 L74 100 H26 L25 40 L27 14 Z';
  return (
    <svg viewBox="0 0 100 92" className="block w-full h-full" aria-hidden>
      <defs>
        <clipPath id={`b${id}`}><path d={body} /></clipPath>
        <linearGradient id={`s${id}`}>
          <stop offset="0" stopColor="#000" stopOpacity=".32" />
          <stop offset=".3" stopColor="#fff" stopOpacity=".14" />
          <stop offset=".65" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".34" />
        </linearGradient>
      </defs>
      {[1, -1].map((side) => (
        <g key={side} transform={side === 1 ? undefined : 'matrix(-1 0 0 1 100 0)'}>
          <path d={`M28 13 Q14 18 10 ${cuff - 6} L9 ${cuff} L24 ${cuff + 3} L29 38 Z`} fill={kit.sleeve} />
          <path d={`M10 ${cuff - 5} L9 ${cuff} L24 ${cuff + 3} L25 ${cuff - 2} Z`} fill={kit.trim} />
          <path d={`M28 13 Q14 18 10 ${cuff - 6} L9 ${cuff} L24 ${cuff + 3} L29 38 Z`} fill="#000" opacity=".12" />
        </g>
      ))}
      <path d={body} fill={kit.body} />
      {kit.stripe && (
        <g clipPath={`url(#b${id})`} fill={kit.stripe}>
          {[30, 46.5, 63].map((x) => <rect key={x} x={x} width="7" height="100" />)}
        </g>
      )}
      <path d={body} fill={`url(#s${id})`} />
      <path d="M36 9 Q50 24 64 9" fill="none" stroke={kit.trim} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** `phase` is only known on the live page. */
type CardPick = Pick & { phase?: 'done' | 'playing' | 'waiting' };

function PlayerCard({ p }: { p: CardPick }) {
  const { tx } = useLanguage();
  const benched = p.mult === 0;
  const badge = 'absolute top-1 w-4 h-4 sm:w-6 sm:h-6 rounded-full flex items-center justify-center font-score font-bold text-xs sm:text-base leading-none shadow';
  return (
    <div className="relative w-full rounded-md overflow-hidden border border-white/40 bg-white/15 shadow-lg">
      <div className="h-11 sm:h-[4.75rem] px-[8%] pt-1 sm:pt-2 overflow-hidden flex justify-center">
        <div className="w-full max-w-[3.25rem] sm:max-w-[5.25rem]"><Shirt club={p.club} keeper={p.pos === 1} /></div>
      </div>
      {p.role && (
        <span className={`${badge} left-1 ${p.role === 'C' ? 'bg-[#C8FF3D] text-[#0A1C0C]' : 'bg-[#0A1C12] text-white'}`} title={p.role === 'C' ? tx('الكابتن', 'Captain') : tx('نائب الكابتن', 'Vice-captain')}>
          {p.role}
        </span>
      )}
      {p.cameOn && (
        <span className={`${badge} right-1 bg-[#5EE28A] text-[#0A1C0C]`} title={tx('دخل بديلاً تلقائياً', 'Automatic substitute')}>⇄</span>
      )}
      <div className="relative bg-white text-[#0A2015] text-center text-[10px] sm:text-sm font-semibold leading-4 sm:leading-6 px-0.5 truncate">{p.name}</div>
      <div className={`relative bg-[#0A2015] text-center font-score font-bold text-sm sm:text-lg leading-5 sm:leading-6 ${p.phase === 'playing' ? 'underline decoration-2 underline-offset-2 decoration-[#FF7A6B]' : ''} ${benched ? 'text-white/70' : 'text-[#C8FF3D]'}`}>
        {p.phase === 'waiting' ? '–' : p.points * Math.max(1, p.mult)}
      </div>
    </div>
  );
}

/** Pitch in perspective, seen from behind the halfway line. */
export function Pitch() {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 800 700" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
      <defs>
        <clipPath id={`p${id}`}><path d="M110 34 H690 L830 700 H-30 Z" /></clipPath>
        <pattern id={`n${id}`} width="9" height="9" patternUnits="userSpaceOnUse">
          <path d="M0 0H9V9" fill="none" stroke="#fff" strokeOpacity=".35" />
        </pattern>
      </defs>
      <g clipPath={`url(#p${id})`}>
        <rect width="800" height="700" fill="#1B7A44" />
        {[[34, 60], [160, 78], [320, 94], [512, 110]].map(([y, h]) => <rect key={y} y={y} width="800" height={h} fill="#186B3C" />)}
      </g>
      <g fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2.5">
        <path d="M124 46 H676 L816 700 M124 46 L-16 700" />
        <path d="M240 46 L206 142 H594 L560 46" />
        <path d="M318 46 L304 92 H496 L482 46" />
        <path d="M322 142 Q400 186 478 142" />
        <path d="M0 560 H800" />
        <ellipse cx="400" cy="560" rx="120" ry="78" />
      </g>
      <rect x="342" y="6" width="116" height="40" fill={`url(#n${id})`} stroke="#fff" strokeWidth="4" />
    </svg>
  );
}

/** Starters and bench on the pitch; left-to-right in both languages, matching the official game. */
export function PitchView({ starters, bench }: { starters: CardPick[]; bench: CardPick[] }) {
  const { tx } = useLanguage();
  const lines = [1, 2, 3, 4].map((pos) => starters.filter((p) => p.pos === pos));
  const place = ['', tx('حارس', 'GKP'), tx('دفاع', 'DEF'), tx('وسط', 'MID'), tx('هجوم', 'FWD')];
  return (
    <div dir="ltr" className="relative isolate rounded-xl overflow-hidden bg-[#0A2015]">
      <Pitch />
      <div className="relative pt-9 sm:pt-7 space-y-3 sm:space-y-4">
        {lines.map((line, i) => (
          <div key={i} className={`flex justify-evenly ${i === 0 ? '' : i === 1 ? 'px-[5%]' : 'px-[1%]'}`}>
            {line.map((p) => <div key={p.id} className="w-[18.5%] max-w-[7rem]"><PlayerCard p={p} /></div>)}
          </div>
        ))}
        <div className="mx-auto w-[96%] sm:w-[86%] rounded-t-xl bg-[#DDF3E2]/25 backdrop-blur-sm border border-b-0 border-white/30 px-2 pt-2 pb-3">
          <div className="flex justify-evenly">
            {bench.map((p, i) => (
              <div key={p.id} className="w-[21%] max-w-[7rem]">
                <div dir="auto" className="text-center text-xs sm:text-sm font-semibold text-white mb-1">{i > 0 && `${i}. `}{place[p.pos]}</div>
                <PlayerCard p={p} />
              </div>
            ))}
          </div>
          <p dir="auto" className="text-center text-white font-semibold text-sm mt-2">
            {tx('الدكة', 'Bench')} <span className="num text-base">{bench.reduce((s, p) => s + p.points, 0)}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

/** One manager's lineup for a gameweek, laid out like the official game. */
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

  const entry = getManager(managerId)?.entries[week - 1];
  const stat = (label: string, value: React.ReactNode) => (
    <div className="text-center">
      <div className="num text-2xl sm:text-4xl leading-none">{value}</div>
      <div className="text-xs sm:text-sm text-mute mt-1">{label}</div>
    </div>
  );

  return (
    <div>
      {entry && (
        <div className="max-w-md mx-auto mb-5">
        <div className="grid grid-cols-3 items-center">
          {stat(tx('متوسط دورينا', 'League average'), Math.round(weekGrossAvg[week - 1]))}
          <div className="rounded-xl bg-lime text-on-lime text-center py-2">
            <div className="num text-5xl sm:text-6xl leading-none">{entry.gross}</div>
            <div className="text-xs sm:text-sm font-semibold">
              {entry.cost > 0
                ? tx(`خصم ${entry.cost} من المجموع`, `-${entry.cost} off the total`)
                : tx('نقاط الجولة', 'Points')}
            </div>
          </div>
          {stat(tx('الأعلى في دورينا', 'League best'), Math.max(...weeks[week - 1].map((e) => e.gross)))}
        </div>
        {entry.chip && (
          <div className="mt-3 text-center">
            <span className="inline-block rounded-md ring-2 ring-gold"><ChipTag chip={entry.chip} /></span>
          </div>
        )}
        </div>
      )}

      <PitchView starters={squad.starters} bench={squad.bench} />

      <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-mute">
        <span>{tx('قيمة الفريق', 'Team value')} <span className="num text-base text-ink">£{squad.value.toFixed(1)}m</span></span>
        <span>{tx('الترتيب العالمي', 'World rank')} <span className="num text-base text-ink">{squad.rank.toLocaleString('en-US')}</span></span>
        {!isFinal(week) && <span className="text-gold">{tx('بانتظار الاعتماد الرسمي للجولة', 'Waiting for the official confirmation')}</span>}
      </p>
    </div>
  );
}
