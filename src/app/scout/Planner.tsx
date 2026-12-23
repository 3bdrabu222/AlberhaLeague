'use client';

import { ReactNode, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  Game, ScoutData, ScoutPlayer, Squad, Swap, applySwaps, bankAfter, bestSquad, costOf, crowded, hitFor, lineup, squadPoints, strength, sumXp, swapsBetween, worthIt,
} from '@/utils/scout';
import { Board, Person, f1, money, signed, usePlace } from './Board';

interface Props {
  data: ScoutData; me: number; squad: ScoutPlayer[]; info: Squad; byId: Map<number, ScoutPlayer>;
  weeks: number; free: number; horizonPicker: ReactNode; freePicker: ReactNode; opponents: (g: Game[]) => string;
}
interface Draft { swaps: Swap[]; chip: boolean }

const readDraft = (key: string): Draft => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '');
    if (Array.isArray(saved.swaps)) return { swaps: saved.swaps.filter(Array.isArray), chip: saved.chip === true };
  } catch { /* nothing saved yet */ }
  return { swaps: [], chip: false };
};

/** Try transfers like the official page and see at once what they do to the expected points. */
export default function Planner({ data, me, squad, info, byId, weeks, free, horizonPicker, freePicker, opponents }: Props) {
  const { tx } = useLanguage();
  const key = `scout-try-${me}`;
  const [draft, setDraft] = useState<Draft>(() => readDraft(key));
  const [past, setPast] = useState<Draft[]>([]);
  const [view, setView] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [ideal, setIdeal] = useState<{ weeks: number; squad: ScoutPlayer[]; from: ScoutPlayer[] } | null>(null);

  useEffect(() => localStorage.setItem(key, JSON.stringify(draft)), [key, draft]);

  // The search takes a moment, so let the page appear first.
  useEffect(() => {
    const timer = setTimeout(() => setIdeal({ weeks, from: squad, squad: bestSquad(squad, info, data.players, weeks) }), 50);
    return () => clearTimeout(timer);
  }, [squad, info, data, weeks]);
  const top = ideal && ideal.weeks === weeks && ideal.from === squad ? ideal.squad : null;

  const trial = useMemo(() => applySwaps(squad, draft.swaps, byId), [squad, draft.swaps, byId]);
  const swaps = useMemo(() => swapsBetween(squad, trial), [squad, trial]);
  const week = Math.min(view, weeks - 1);

  const change = (next: Draft) => {
    setPast([...past.slice(-19), draft]);
    setDraft(next);
  };
  const setTeam = (team: ScoutPlayer[], chip = draft.chip) => change({ swaps: swapsBetween(squad, team), chip });
  const replace = (out: ScoutPlayer, into: ScoutPlayer) => {
    setTeam(trial.map((p) => (p === out ? into : p)));
    setPicked(null);
  };

  const half = data.weeks[0] <= data.chipDeadline ? 1 : 2;
  const unused = (name: string) => !info.chips.some((c) => c.name === name && c.half === half);
  // A Free Hit squad lasts one gameweek, so it only fits the one-gameweek forecast.
  const chipNames = [unused('wildcard') && tx('وايلد كارد', 'Wildcard'), weeks === 1 && unused('freehit') && tx('فري هت', 'Free Hit')].filter(Boolean);
  const chipLeft = chipNames.length > 0;
  const noHit = draft.chip && chipLeft;

  const before = squadPoints(squad, weeks);
  const gross = squadPoints(trial, weeks);
  const hit = noHit ? 0 : hitFor(swaps.length, free);
  const net = gross - hit - before;
  const bank = bankAfter(info, squad, trial);
  const clubs = crowded(trial);
  const rate = (team: ScoutPlayer[]) => (top ? Math.min(100, Math.round((strength(team, weeks) / Math.max(1, strength(top, weeks))) * 100)) : null);
  const rating = rate(trial), oldRating = rate(squad);
  const isTop = !!top && !swapsBetween(top, trial).length;

  const verdict = (() => {
    if (bank < 0) return { bad: true, text: tx(`ينقصك ${money(-bank)}. بِع لاعباً أغلى أو اختر بديلاً أرخص.`, `You are ${money(-bank)} short. Sell someone dearer or pick someone cheaper.`) };
    if (clubs.length) return { bad: true, text: tx(`أكثر من 3 لاعبين من ${clubs.map((c) => data.teams[c].name).join('، ')}، وهذا ممنوع.`, `More than 3 players from ${clubs.map((c) => data.teams[c].name).join(', ')} is not allowed.`) };
    if (!swaps.length) return { text: tx('اضغط على أي لاعب في الملعب لترى بدلاءه.', 'Tap any player on the pitch to see replacements.') };
    if (net < 0 && gross > before) return { bad: true, text: tx(`تشكيلة أقوى بـ ${f1(gross - before)} نقطة، لكن خصم الانتقالات (${hit}) أكبر من الفائدة.`, `Stronger by ${f1(gross - before)} points, but the ${hit}-point hit costs more than it gains.`) };
    if (net < 0) return { bad: true, text: tx('هذه التشكيلة أضعف من تشكيلتك الحالية.', 'This squad is weaker than your current one.') };
    if (net < worthIt(weeks) * (noHit ? 1 : swaps.length)) return { text: tx('التحسن صغير وقد لا يستحق الانتقال.', 'A small gain that may not be worth the transfer.') };
    return { good: true, text: tx('تحسّن واضح على تشكيلتك الحالية.', 'A clear improvement on your current squad.') };
  })();

  const stat = (label: string, value: ReactNode, note?: ReactNode) => (
    <div className="rounded-lg bg-raise p-3 text-center">
      <div className="text-xs text-mute">{label}</div>
      <div className="num text-3xl leading-tight" dir="ltr">{value}</div>
      <div className="text-xs text-mute">{note}</div>
    </div>
  );
  const tone = (v: number) => (v >= 0.05 ? 'text-up' : v <= -0.05 ? 'text-down' : 'text-mute');
  const target = picked === null ? undefined : trial.find((p) => p.id === picked);

  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        {horizonPicker}
        {freePicker}
        {chipLeft && (
          <label className="flex items-center gap-2 min-h-[44px] text-sm cursor-pointer">
            <input type="checkbox" checked={draft.chip} onChange={(e) => change({ ...draft, chip: e.target.checked })} className="w-5 h-5 accent-current text-lime" />
            {tx('بلا خصم', 'No hits')} ({chipNames.join(tx(' أو ', ' or '))})
          </label>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" aria-live="polite">
        {stat(tx('تقييم التشكيلة', 'Squad rating'), rating === null ? '...' : <>{rating}<span className="text-base text-mute">/100</span></>, swaps.length && oldRating !== null ? tx(`الحالية ${oldRating}`, `now ${oldRating}`) : null)}
        {stat(tx('النقاط المتوقعة', 'Expected points'), <span className="text-lime">{f1(gross - hit)}</span>, hit ? tx(`بعد خصم ${hit}`, `after a ${hit}-point hit`) : swaps.length ? tx(`الحالية ${f1(before)}`, `now ${f1(before)}`) : null)}
        {stat(tx('الفرق عن تشكيلتك', 'Against your squad'), <span className={tone(net)}>{signed(net)}</span>, tx(`عدد الانتقالات ${swaps.length}`, `${swaps.length} transfers`))}
        {stat(tx('يبقى في البنك', 'Left in the bank'), <span className={bank < 0 ? 'text-down' : ''}>{money(bank)}</span>)}
      </div>

      <p role="status" className={`rounded-lg border-2 p-3 font-semibold ${verdict.bad ? 'border-down' : verdict.good ? 'border-lime' : 'border-line'}`}>{verdict.text}</p>

      <div role="group" aria-label={tx('الجولة المعروضة', 'Gameweek shown')} className="flex gap-2 overflow-x-auto">
        {data.weeks.slice(0, weeks).map((w, i) => {
          const now = lineup(trial, i).total;
          const diff = now - lineup(squad, i).total;
          return (
            <button key={w} onClick={() => setView(i)} aria-pressed={week === i} className={`shrink-0 min-w-[5.5rem] rounded-lg border-2 bg-raise px-3 py-2 text-center ${week === i ? 'border-lime' : 'border-transparent'}`}>
              <span className="block text-xs text-mute">{tx(`الجولة ${w}`, `GW ${w}`)}</span>
              <span className="num block text-xl">{f1(now)}</span>
              {swaps.length > 0 && <span dir="ltr" className={`num block text-sm ${tone(diff)}`}>{signed(diff)}</span>}
            </button>
          );
        })}
      </div>

      <Board squad={trial} teams={data.teams} week={week} fresh={new Set(swaps.map(([, into]) => into))} onPick={(p) => setPicked(p.id)} />

      <div className="flex flex-wrap gap-2">
        <button onClick={() => { setDraft(past[past.length - 1]); setPast(past.slice(0, -1)); }} disabled={!past.length} className="btn-quiet disabled:opacity-40">{tx('تراجع', 'Undo')}</button>
        <button onClick={() => setTeam(squad)} disabled={!swaps.length} className="btn-quiet disabled:opacity-40">{tx('ارجع لتشكيلتي', 'Back to my squad')}</button>
        <button onClick={() => top && setTeam(top, chipLeft)} disabled={!top || isTop} className="btn-quiet disabled:opacity-40">{tx('أقوى تشكيلة بميزانيتي (تفيد مع الوايلد كارد)', 'Strongest squad for my budget (for a Wildcard)')}</button>
      </div>

      {swaps.length > 0 && (
        <div>
          <h2 className="title mb-2">{tx('انتقالاتك التجريبية', 'Trial transfers')}</h2>
          <ul>
            {swaps.map(([o, i]) => {
              const out = byId.get(o)!, into = byId.get(i)!;
              return (
                <li key={o} className="flex items-center gap-3 py-3 border-b border-line last:border-0">
                  <div className="flex-1 grid grid-cols-2 gap-3 min-w-0">
                    <div className="min-w-0"><span className="text-xs font-semibold text-down">{tx('بِع', 'Sell')}</span><Person p={out} teams={data.teams}><span className="num">{money(costOf(info, out))}</span></Person></div>
                    <div className="min-w-0"><span className="text-xs font-semibold text-up">{tx('اشترِ', 'Buy')}</span><Person p={into} teams={data.teams}><span className="num">{money(into.price)}</span></Person></div>
                  </div>
                  <button onClick={() => replace(into, out)} aria-label={tx(`ألغِ شراء ${into.name}`, `Cancel ${into.name}`)} className="btn-quiet !px-0 w-11 shrink-0">✕</button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="text-xs text-mute">
        {tx(
          'التقييم 100 يعني أقوى تشكيلة وجدتها بميزانيتك. النقاط لأفضل 11 لاعباً مع الكابتن في كل جولة. هذه تجربة فقط، ونفّذ انتقالاتك في الموقع الرسمي. إن كنت أجريت انتقالات لهذه الجولة فأدخلها هنا، لأن الموقع الرسمي لا يُظهرها قبل الموعد.',
          'A rating of 100 is the strongest squad found for your budget. Points use the best eleven with captain each gameweek. This is only a trial: make the real transfers on the FPL site. If you already made some this gameweek, enter them here, because FPL hides them until the deadline.'
        )}
      </p>

      {target && (
        <div>
          <Market
            key={target.id} out={target} trial={trial} squad={squad} info={info} data={data} weeks={weeks} opponents={opponents}
            onClose={() => setPicked(null)} onBuy={(p) => replace(target, p)}
          />
        </div>
      )}
    </section>
  );
}

type Order = 'gain' | 'next' | 'price';
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Replacements for one player, ranked by what each adds to the whole team. */
function Market({ out, trial, squad, info, data, weeks, opponents, onBuy, onClose }: {
  out: ScoutPlayer; trial: ScoutPlayer[]; squad: ScoutPlayer[]; info: Squad; data: ScoutData; weeks: number;
  opponents: (g: Game[]) => string; onBuy: (p: ScoutPlayer) => void; onClose: () => void;
}) {
  const { tx } = useLanguage();
  const place = usePlace();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState<Order>('gain');
  const [allowed, setAllowed] = useState(true);
  const [show, setShow] = useState(20);
  const search = plain(useDeferredValue(query.trim()));

  useEffect(() => {
    dialog.current?.showModal();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const spend = bankAfter(info, squad, trial) + costOf(info, out);
  const options = useMemo(() => {
    const base = squadPoints(trial, weeks);
    return data.players.filter((p) => p.pos === out.pos && !trial.includes(p)).map((p) => {
      const next = trial.map((x) => (x === out ? p : x));
      return { p, cost: costOf(info, p), gain: squadPoints(next, weeks) - base, full: crowded(next).includes(p.team) };
    });
  }, [data, trial, out, info, weeks]);

  const list = options
    .filter((o) => !allowed || (o.cost <= spend && !o.full))
    .filter((o) => !search || plain(o.p.name).includes(search) || plain(data.teams[o.p.team].name).includes(search))
    .sort((a, b) => (order === 'price' ? b.cost - a.cost : order === 'next' ? b.p.xp[0] - a.p.xp[0] : b.gain - a.gain) || sumXp(b.p, weeks) - sumXp(a.p, weeks));

  return (
    <dialog
      ref={dialog} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} aria-label={tx(`بدلاء ${out.name}`, `Replacements for ${out.name}`)}
      className="m-0 mt-auto sm:m-auto w-full max-w-none sm:max-w-2xl h-[88dvh] max-h-none rounded-t-2xl sm:rounded-2xl bg-panel text-ink p-0 backdrop:bg-black/60"
    >
      <div className="h-full flex flex-col">
        <div className="p-4 space-y-3 border-b border-line">
          <div className="flex items-center justify-between gap-3">
            <Person p={out} teams={data.teams}>{place(out.pos)}{tx('، تبيعه بـ ', ', sells for ')}<span className="num">{money(costOf(info, out))}</span></Person>
            <button onClick={onClose} className="btn-quiet shrink-0">{tx('إغلاق', 'Close')}</button>
          </div>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx('ابحث باسم اللاعب أو النادي', 'Search player or club')} aria-label={tx('بحث', 'Search')} className="input-field min-h-[48px]" />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <select value={order} onChange={(e) => setOrder(e.target.value as Order)} aria-label={tx('الترتيب', 'Sort by')} className="select !w-auto">
              <option value="gain">{tx('الأكثر فائدة لتشكيلتك', 'Helps your team most')}</option>
              <option value="next">{tx('نقاط الجولة القادمة', 'Next gameweek points')}</option>
              <option value="price">{tx('الأغلى', 'Most expensive')}</option>
            </select>
            <label className="flex items-center gap-2 min-h-[44px] cursor-pointer">
              <input type="checkbox" checked={allowed} onChange={(e) => setAllowed(e.target.checked)} className="w-5 h-5" />
              <span>{tx('المتاح لي فقط، حتى', 'Only those I can buy, up to')} <span className="num">{money(spend)}</span></span>
            </label>
          </div>
        </div>
        <ul className="flex-1 overflow-y-auto overscroll-contain px-4">
          {list.slice(0, show).map(({ p, cost, gain, full }) => (
            <li key={p.id} className="border-b border-line last:border-0">
              <button onClick={() => onBuy(p)} className="w-full py-3 flex items-center justify-between gap-3 text-start hover:bg-raise">
                <Person p={p} teams={data.teams}>
                  <span className="num">{money(cost)}</span>{tx('، ', ', ')}{opponents(data.teams[p.team].games[0])}
                  {p.status !== 'a' && <span className="block text-gold">{tx('مشاركته', 'Chance of playing')} {p.chance}%</span>}
                  {cost > spend && <span className="block text-down">{tx('أغلى من ميزانيتك', 'Over your budget')}</span>}
                  {full && <span className="block text-down">{tx('عندك 3 من ناديه', 'You have 3 from his club')}</span>}
                </Person>
                <span className="shrink-0 flex gap-4 text-center">
                  <span><span className="num block text-xl">{f1(sumXp(p, weeks))}</span><span className="block text-xs text-mute">{tx('متوقع', 'Expected')}</span></span>
                  <span><span dir="ltr" className={`num block text-xl ${gain >= 0.05 ? 'text-up' : gain <= -0.05 ? 'text-down' : 'text-mute'}`}>{signed(gain)}</span><span className="block text-xs text-mute">{tx('لتشكيلتك', 'Your team')}</span></span>
                </span>
              </button>
            </li>
          ))}
          {!list.length && <li className="py-8 text-center text-mute">{tx('لا يوجد لاعب بهذه الشروط.', 'No players match.')}</li>}
          {list.length > show && <li className="py-4"><button onClick={() => setShow(show + 20)} className="btn-quiet w-full">{tx('اعرض المزيد', 'Show more')}</button></li>}
        </ul>
      </div>
    </dialog>
  );
}
