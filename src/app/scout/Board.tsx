import { ReactNode } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Pitch, Shirt } from '@/components/SquadView';
import { ScoutPlayer, Team, lineup } from '@/utils/scout';

type Teams = Record<string, Team>;

export const f1 = (v: number) => v.toFixed(1);
export const signed = (v: number) => `${v >= 0.05 ? '+' : ''}${Math.abs(v) < 0.05 ? '0.0' : f1(v)}`;
export const money = (v: number) => `${v < 0 ? '-' : ''}£${(Math.abs(v) / 10).toFixed(1)}m`;

export function usePlace() {
  const { tx } = useLanguage();
  return (pos: number) => ['', tx('حارس', 'GKP'), tx('دفاع', 'DEF'), tx('وسط', 'MID'), tx('هجوم', 'FWD')][pos];
}

export function Person({ p, teams, children }: { p: ScoutPlayer; teams: Teams; children?: ReactNode }) {
  const place = usePlace();
  return (
    <div className="flex items-center gap-3 min-w-0">
      <span className="w-9 shrink-0"><Shirt club={teams[p.team].short} keeper={p.pos === 1} /></span>
      <span className="min-w-0">
        <span className="block font-bold truncate" dir="auto">{p.name}</span>
        <span className="block text-sm text-mute">{children ?? <>{place(p.pos)} <span className="num">{money(p.price)}</span></>}</span>
      </span>
    </div>
  );
}

/** The best eleven of a squad for one gameweek, with expected points. Tapping a player calls onPick. */
export function Board({ squad, teams, week = 0, fresh, onPick }: { squad: ScoutPlayer[]; teams: Teams; week?: number; fresh?: Set<number>; onPick?: (p: ScoutPlayer) => void }) {
  const { tx } = useLanguage();
  const place = usePlace();
  const best = lineup(squad, week);

  const card = (p: ScoutPlayer) => {
    const mark = p === best.captain ? 'C' : p === best.vice ? 'V' : '';
    const look = `relative block w-full rounded-md overflow-hidden border bg-white/15 shadow-lg ${fresh?.has(p.id) ? 'border-[#C8FF3D] ring-2 ring-[#C8FF3D]' : 'border-white/40'}`;
    const body = (
      <>
        <span className="h-10 sm:h-16 px-[8%] pt-1 overflow-hidden flex justify-center">
          <span className="block w-full max-w-[3rem] sm:max-w-[4.5rem]"><Shirt club={teams[p.team].short} keeper={p.pos === 1} /></span>
        </span>
        {mark && <span className={`absolute top-1 left-1 w-4 h-4 sm:w-6 sm:h-6 rounded-full flex items-center justify-center font-score font-bold text-xs sm:text-base ${mark === 'C' ? 'bg-[#C8FF3D] text-[#0A1C0C]' : 'bg-[#0A1C12] text-white'}`}>{mark}</span>}
        {p.status !== 'a' && <span className="absolute top-1 right-1 w-4 h-4 sm:w-6 sm:h-6 rounded-full flex items-center justify-center bg-[#FFC83D] text-[#0A1C0C] font-bold text-xs sm:text-base" title={p.news}>!</span>}
        <span className="block bg-white text-[#0A2015] text-center text-[10px] sm:text-sm font-semibold leading-4 sm:leading-6 px-0.5 truncate">{p.name}</span>
        <span className="block bg-[#0A2015] text-center font-score font-bold text-sm sm:text-lg leading-5 sm:leading-6 text-[#C8FF3D]">{f1(p.xp[week])}</span>
      </>
    );
    return onPick
      ? <button type="button" onClick={() => onPick(p)} aria-label={`${tx('بدّل', 'Replace')} ${p.name}`} className={look}>{body}</button>
      : <div className={look}>{body}</div>;
  };

  return (
    <div dir="ltr" className="relative isolate rounded-xl overflow-hidden bg-[#0A2015]">
      <Pitch />
      <div className="relative pt-9 sm:pt-7 space-y-3 sm:space-y-4">
        {[1, 2, 3, 4].map((pos, i) => (
          <div key={pos} className={`flex justify-evenly ${i === 0 ? '' : i === 1 ? 'px-[5%]' : 'px-[1%]'}`}>
            {best.xi.filter((p) => p.pos === pos).map((p) => <div key={p.id} className="w-[18.5%] max-w-[7rem]">{card(p)}</div>)}
          </div>
        ))}
        <div className="mx-auto w-[96%] sm:w-[86%] rounded-t-xl bg-[#DDF3E2]/25 border border-b-0 border-white/30 px-2 pt-2 pb-3">
          <div className="flex justify-evenly">
            {best.bench.map((p, i) => (
              <div key={p.id} className="w-[21%] max-w-[7rem]">
                <div dir="auto" className="text-center text-xs sm:text-sm font-semibold text-white mb-1">{i > 0 && `${i}. `}{place(p.pos)}</div>
                {card(p)}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
