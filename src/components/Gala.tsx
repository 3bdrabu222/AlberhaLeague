'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import { buildGala } from '@/utils/gala';
import { WEEKS, getManager, league, managers } from '@/utils/league';
import { Calls } from '@/utils/predictions';

const DRUMROLL = 2200;
type Step = 'open' | 'nominees' | 'drum' | 'winner' | 'podium';

/** Paper confetti. Fixed numbers, so the server and the phone draw the same pieces. */
const CONFETTI = Array.from({ length: 44 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 53) % 90) / 100,
  time: 2.4 + ((i * 29) % 20) / 10,
  color: ['#FFC83D', '#C8FF3D', '#FF7A6B', '#FFF3E4'][i % 4],
}));

export default function Gala() {
  const { tx, translatePlayerName } = useLanguage();
  const [calls, setCalls] = useState<Calls>();
  const [at, setAt] = useState(0);
  const [step, setStep] = useState<Step | null>(null);
  /** The results list would spoil the show, so it waits for the end of it. */
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    // Without saved predictions the show simply has one prize fewer.
    fetch('/api/predict').then((r) => (r.ok ? r.json() : null)).then((d) => d?.enabled && setCalls(d.calls)).catch(() => {});
    setSeen(localStorage.getItem('gala-seen') === league.season);
  }, []);

  const prizes = useMemo(() => buildGala(calls), [calls]);
  const now = prizes[at];
  const player = (id: number) => getManager(id)!.player;
  const name = (id: number) => translatePlayerName(player(id).name);
  const names = (ids: number[]) => ids.map(name).join(tx(' و', ' & '));

  const start = () => { setAt(0); setStep('open'); };
  const close = useCallback(() => setStep(null), []);
  const finish = () => {
    setStep('podium');
    localStorage.setItem('gala-seen', league.season);
    setSeen(true);
  };

  useEffect(() => {
    if (step !== 'open' && step !== 'drum') return;
    const timer = setTimeout(() => setStep(step === 'open' ? 'nominees' : 'winner'), step === 'open' ? 1800 : DRUMROLL);
    return () => clearTimeout(timer);
  }, [step]);

  const live = step !== null;
  useEffect(() => {
    if (!live) return;
    const keys = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', keys);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', keys); };
  }, [live, close]);

  const share = () => {
    const text = [
      `🎭 *${tx(`حفل نهاية الموسم ${league.season}`, `End of season awards ${league.season}`)}*`,
      '',
      ...prizes.map((p) => `${p.icon} ${tx(...p.title)}: ${names(p.winners.map((w) => w.id))}`),
      '',
      `${window.location.origin}/gala`,
    ].join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const gold = 'btn !min-h-[52px] !px-8 !text-lg bg-[#FFC83D] text-[#2A1C00] hover:opacity-90';
  const plain = 'btn bg-white/10 text-[#FFF3E4] hover:bg-white/20';
  const podium = [managers[1], managers[0], managers[2]].filter(Boolean);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-xl bg-[#3A0A16] text-[#FFF3E4] text-center px-4 py-12 sm:py-16">
        <Curtain className="inset-y-0 start-0 w-[14%]" />
        <Curtain className="inset-y-0 end-0 w-[14%]" />
        <div className="relative max-w-xl mx-auto space-y-4">
          <h1 className="font-display text-4xl sm:text-6xl leading-tight">{tx('حفل نهاية الموسم', 'End of season awards')}</h1>
          <p className="text-lg">{tx(`انتهى الموسم، والجوائز ${prizes.length}. اجمع القروب واضغط الزر.`, `The season is over and there are ${prizes.length} prizes. Gather the group and press the button.`)}</p>
          <button onClick={start} className={gold}>{seen ? tx('أعد الحفل', 'Watch it again') : tx('افتح الستار', 'Open the curtain')}</button>
        </div>
      </section>

      <section className="card">
        <h2 className="title mb-3">{seen ? tx('الفائزون', 'The winners') : tx('جوائز الحفل', 'The prizes')}</h2>
        <ul className={seen ? '' : 'grid grid-cols-2 lg:grid-cols-4 gap-3'}>
          {prizes.map((p) => (seen ? (
            <li key={p.key} className="flex items-center gap-3 border-b border-line last:border-0 py-3">
              <span className="text-3xl" aria-hidden>{p.icon}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm text-mute">{tx(...p.title)}</span>
                <span className="block font-bold">{names(p.winners.map((w) => w.id))}</span>
              </span>
              <span className={`num text-3xl ${p.shame ? 'text-down' : 'text-lime'}`}>{p.winners[0].show}</span>
            </li>
          ) : (
            <li key={p.key} className="rounded-lg bg-raise p-3 flex items-center gap-3">
              <span className="text-3xl" aria-hidden>{p.icon}</span>
              <span className="font-bold">{tx(...p.title)}</span>
            </li>
          )))}
        </ul>
        {seen && <button onClick={share} className="btn-lime w-full mt-4">{tx('أرسل النتائج للقروب', 'Send the results to the group')}</button>}
      </section>

      {step && now && (
        <div role="dialog" aria-modal="true" aria-label={tx('حفل نهاية الموسم', 'End of season awards')} className="!mt-0 fixed inset-0 z-50 overflow-hidden bg-[#1C0409] text-[#FFF3E4]">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_42%,rgba(255,200,61,0.20),transparent)]" />
          {step === 'winner' && !now.shame && <Confetti key={now.key} />}
          {step === 'podium' && <Confetti />}

          <div className="relative h-full max-w-2xl mx-auto flex flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3 min-h-[44px]">
              <span className="text-sm font-semibold text-[#E5BFB4]">
                {step === 'podium' ? league.name : tx(`الجائزة ${at + 1} من ${prizes.length}`, `Prize ${at + 1} of ${prizes.length}`)}
              </span>
              <button onClick={close} className={`${plain} !px-4 text-xl`} aria-label={tx('إغلاق', 'Close')}>×</button>
            </div>

            <div key={`${at}-${step === 'podium'}`} aria-live="polite" className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] flex flex-col">
              <div className="my-auto py-3 flex flex-col items-center text-center gap-4 sm:gap-5">
                {step === 'podium' ? (
                  <>
                    <h2 className="font-display text-4xl sm:text-5xl">{tx('منصة التتويج', 'The podium')}</h2>
                    <div className="flex items-end justify-center gap-2 sm:gap-4 w-full max-w-md">
                      {podium.map((m) => {
                        const rank = m.ranks[WEEKS - 1];
                        return (
                          <div key={m.player.id} className="flex-1 min-w-0 flex flex-col items-center gap-2">
                            <PlayerAvatar player={m.player} size={rank === 1 ? 'xl' : 'lg'} className={rank === 1 ? '!border-[#FFC83D]' : '!border-[#E5BFB4]'} />
                            <span className="font-bold leading-tight">{name(m.player.id)}</span>
                            <div
                              style={{ animationDelay: `${(3 - Math.min(3, rank)) * 0.35}s` }}
                              className={`w-full origin-bottom rounded-t-lg flex flex-col items-center justify-center animate-[grow_.6s_ease-out_both] ${rank === 1 ? 'h-40 bg-[#FFC83D] text-[#2A1C00]' : rank === 2 ? 'h-28 bg-[#D9DEE0] text-[#1B2327]' : 'h-20 bg-[#CE8B5A] text-[#2E1507]'}`}
                            >
                              <span className="num text-4xl leading-none">{rank}</span>
                              <span className="num text-xl">{m.total}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-lg max-w-md">{tx('شكراً لكل من شارك، وللدكة التي لم تشارك.', 'Thanks to everyone who played, and to the benches that did not.')}</p>
                  </>
                ) : step === 'winner' ? (
                  <>
                    <p className="text-xl font-semibold"><span aria-hidden>{now.icon}</span> {tx(...now.title)}</p>
                    <div className="flex justify-center">
                      {now.winners.map((w, i) => <PlayerAvatar key={w.id} player={player(w.id)} size={now.winners.length > 2 ? 'lg' : 'xl'} className={`!border-4 !border-[#FFC83D] animate-[pop_.6s_ease-out_both] ${now.winners.length === 1 ? '!w-36 !h-36 sm:!w-44 sm:!h-44' : i ? '-ms-4' : ''}`} />)}
                    </div>
                    <h2 className={`font-display leading-tight ${now.winners.length > 2 ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'} animate-[rise_.5s_.15s_ease-out_both]`}>{names(now.winners.map((w) => w.id))}</h2>
                    <div className="num text-7xl leading-none text-[#FFC83D] animate-[rise_.5s_.3s_ease-out_both]">{now.winners[0].show}</div>
                    <div className="text-lg max-w-md animate-[rise_.5s_.45s_ease-out_both]">
                      {now.winners.length === 1
                        ? <p>{tx(...now.winners[0].note)}</p>
                        : now.winners.map((w) => <p key={w.id}>{name(w.id)}: {tx(...w.note)}</p>)}
                    </div>
                    <ul className="w-full max-w-md text-start animate-[rise_.5s_.6s_ease-out_both]">
                      {now.nominees.filter((n) => !now.winners.includes(n)).sort((a, b) => b.value - a.value).map((n) => (
                        <li key={n.id} className="flex items-center gap-3 border-t border-white/15 py-2">
                          <PlayerAvatar player={player(n.id)} size="xs" />
                          <span className="flex-1 min-w-0">
                            <span className="block font-semibold">{name(n.id)}</span>
                            <span className="block text-sm text-[#E5BFB4]">{tx(...n.note)}</span>
                          </span>
                          <span className="num text-2xl">{n.show}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <div className="text-7xl sm:text-8xl" aria-hidden>{now.icon}</div>
                    <h2 className="font-display text-5xl sm:text-6xl leading-tight">{tx(...now.title)}</h2>
                    <p className="text-lg sm:text-xl max-w-md">{tx(...now.intro)}</p>
                    <div className="flex flex-wrap justify-center gap-3 sm:gap-6 w-full">
                      {now.nominees.map((n, i) => (
                        <div
                          key={n.id}
                          style={step === 'drum' ? { animationDelay: `${i * 0.25}s` } : undefined}
                          className={`w-24 sm:w-32 flex flex-col items-center gap-2 ${step === 'drum' ? 'animate-[spot_.75s_ease-in-out_infinite]' : ''}`}
                        >
                          <PlayerAvatar player={player(n.id)} size="lg" className="!border-[#FFC83D]" />
                          <span className="font-bold leading-tight">{name(n.id)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="flex justify-center gap-3 min-h-[52px]">
              {step === 'nominees' && <button onClick={() => setStep('drum')} className={gold}>{tx('من الفائز؟', 'Who won?')}</button>}
              {step === 'drum' && <p className="self-center text-xl font-semibold">{tx('والفائز هو...', 'And the winner is...')}</p>}
              {step === 'winner' && (at < prizes.length - 1
                ? <button onClick={() => { setAt(at + 1); setStep('nominees'); }} className={gold}>{tx('الجائزة التالية', 'Next prize')}</button>
                : <button onClick={finish} className={gold}>{tx('منصة التتويج', 'The podium')}</button>)}
              {step === 'podium' && <>
                <button onClick={share} className={gold}>{tx('أرسل النتائج', 'Send the results')}</button>
                <Link href="/wrapped" className={`${plain} !min-h-[52px]`}>{tx('شريط الموسم', 'Season wrapped')}</Link>
              </>}
            </div>
          </div>

          {step === 'open' && (
            <div aria-hidden className="absolute inset-0">
              <Curtain className="inset-y-0 left-0 w-1/2 animate-[curtain-left_1.2s_.5s_ease-in-out_both]" />
              <Curtain className="inset-y-0 right-0 w-1/2 animate-[curtain-right_1.2s_.5s_ease-in-out_both]" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const Curtain = ({ className }: { className: string }) => (
  <div aria-hidden className={`absolute ${className} bg-[repeating-linear-gradient(90deg,#6E0F22_0,#A3182F_18px,#7D1227_34px,#5A0B1B_44px)]`} />
);

const Confetti = () => (
  <div aria-hidden className="absolute inset-0 pointer-events-none">
    {CONFETTI.map((c, i) => (
      <span key={i} className="absolute -top-6 w-2 h-4 rounded-[1px]" style={{ left: `${c.left}%`, backgroundColor: c.color, animation: `confetti ${c.time}s ${c.delay}s linear both` }} />
    ))}
  </div>
);
