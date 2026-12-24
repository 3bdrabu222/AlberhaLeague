'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import PlayerCard from '@/components/PlayerCard';
import { cardOf } from '@/utils/cards';
import { KINDS, regrets, tellRegret } from '@/utils/regrets';
import { getSquad, secretOf, squadSeason, starOf } from '@/utils/squads';
import { Manager, SEASON_WEEKS, WEEKS, getManager, headToHead, managers, pointsAr, pointsEn, weeksAr, weeksEn } from '@/utils/league';

const SECONDS = 7;
/** Slide colours stay the same in light and dark mode. */
const LOOK = {
  night: 'bg-[#06120C] text-[#ECF6EE]',
  lime: 'bg-[#C8FF3D] text-[#0A1C0C]',
  gold: 'bg-[#FFC83D] text-[#2A1C00]',
  coral: 'bg-[#FF7A6B] text-[#2B0906]',
  mint: 'bg-[#7BE8A5] text-[#06210F]',
};
interface Slide { key: string; look: keyof typeof LOOK; body: ReactNode; stay?: boolean }

export default function Story() {
  const { tx, translatePlayerName } = useLanguage();
  const router = useRouter();
  const m = getManager(Number(useParams().id));
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressed = useRef(0);
  const name = (x: Manager) => translatePlayerName(x.player.name);

  const slides = m ? build(m) : [];
  const slide = slides[at];
  const last = slides.length - 1;
  const running = !!slide && !paused && !slide.stay;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setAt((v) => Math.min(last, v + 1)), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [running, at, last]);

  // The page behind must not scroll while the story covers it.
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const go = (step: number) => setAt((v) => Math.max(0, Math.min(last, v + step)));
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      const forward = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      if (e.key === 'Escape') router.push('/wrapped');
      else if (e.key === forward) setAt((v) => Math.min(last, v + 1));
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') setAt((v) => Math.max(0, v - 1));
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [last, router]);

  function build(me: Manager): Slide[] {
    const id = me.player.id;
    const season = squadSeason.find((s) => s.id === id);
    const star = starOf(id), secret = secretOf(id);
    const regret = regrets.find((r) => r.id === id);
    const card = cardOf(id);
    const bestWeek = me.entries.findIndex((e) => e?.net === me.best) + 1;
    const bestSquad = getSquad(id, bestWeek);
    const place = me.ranks[WEEKS - 1];
    const duels = managers.filter((o) => o !== me).map((o) => ({ o, ...headToHead(me, o) })).sort((a, b) => b.winA - b.winB - (a.winA - a.winB));
    const victim = duels[0], nemesis = duels[duels.length - 1];

    const big = (v: ReactNode) => <div className="num text-[8.5rem] sm:text-[11rem] leading-[0.85] animate-[pop_.6s_ease-out_both]">{v}</div>;
    const lead = (v: string) => <p className="text-xl font-semibold animate-[rise_.5s_ease-out_both]">{v}</p>;
    const head = (v: string) => <h2 className="font-display text-5xl sm:text-6xl leading-tight animate-[rise_.5s_.1s_ease-out_both]">{v}</h2>;
    const note = (v: ReactNode) => <p className="text-lg animate-[rise_.5s_.7s_ease-out_both]">{v}</p>;

    return [
      { key: 'intro', look: 'night', body: <>
        <PlayerAvatar player={me.player} size="xl" className="!w-40 !h-40 !border-[#C8FF3D] animate-[pop_.6s_ease-out_both]" />
        {head(name(me))}
        {note(WEEKS >= SEASON_WEEKS ? tx('هذه قصة موسمك كاملة', 'This is your whole season') : tx(`هذه قصتك بعد ${weeksAr(WEEKS)}`, `Your story after ${weeksEn(WEEKS)}`))}
      </> },
      { key: 'total', look: 'lime', body: <>
        {lead(tx('جمعت حتى الآن', 'So far you have scored'))}
        {big(me.total)}
        {head(tx('نقطة', 'points'))}
        {note(place === 1
          ? tx(`المركز الأول. بقيت على القمة ${weeksAr(me.weeksOnTop)}.`, `First place. You have led for ${weeksEn(me.weeksOnTop)}.`)
          : tx(`المركز ${place}، وبينك وبين الصدارة ${pointsAr(me.gap)}.`, `Position ${place}, ${pointsEn(me.gap)} off the top.`))}
      </> },
      { key: 'best', look: 'night', body: <>
        {lead(tx(`ليلتك الكبيرة كانت الجولة ${bestWeek}`, `Your big night was gameweek ${bestWeek}`))}
        <div className="text-[#C8FF3D]">{big(me.best)}</div>
        {bestSquad?.captain && note(tx(`والكابتن ${bestSquad.captain.name} جاب ${bestSquad.captain.points * Math.max(1, bestSquad.captain.mult)}.`, `Captain ${bestSquad.captain.name} brought ${bestSquad.captain.points * Math.max(1, bestSquad.captain.mult)}.`))}
        {note(tx(`أما أسوأ جولة فكانت ${pointsAr(me.worst)}. لن نتكلم عنها.`, `Your worst was ${pointsEn(me.worst)}. We won’t talk about it.`))}
      </> },
      ...(star ? [{ key: 'star', look: 'gold' as const, body: <>
        {lead(tx('أكثر لاعب خدمك', 'The player who carried you'))}
        {head(star.name)}
        {big(star.points)}
        {note(tx(`نقطة في ${weeksAr(star.weeks)}، مع احتساب الشارة.`, `points in ${weeksEn(star.weeks)}, captaincy included.`))}
      </> }] : []),
      ...(secret ? [{ key: 'secret', look: 'mint' as const, body: <>
        {lead(tx('سلاحك السري', 'Your secret weapon'))}
        {head(secret.name)}
        {big(secret.points)}
        {note(tx('نقطة في جولات لم يملكه فيها أحد غيرك.', 'points in weeks when nobody else had him.'))}
      </> }] : []),
      ...(season?.favourite ? [{ key: 'captain', look: 'night' as const, body: <>
        {lead(tx('الشارة عندك تعرف طريقها', 'Your armband knows where to go'))}
        {head(season.favourite.name)}
        <div className="text-[#FFC83D]">{big(`×${season.favourite.times}`)}</div>
        {season.bestCaptain && note(tx(`أفضل قرار: ${season.bestCaptain.name} في الجولة ${season.bestCaptain.week}، ${pointsAr(season.bestCaptain.points)}.`, `Best call: ${season.bestCaptain.name} in gameweek ${season.bestCaptain.week}, ${pointsEn(season.bestCaptain.points)}.`))}
      </> }] : []),
      ...(regret ? [{ key: 'regret', look: 'coral' as const, body: <>
        {lead(tx('القرار الذي يصحّيك من النوم', 'The decision that keeps you up'))}
        <div className="text-7xl" aria-hidden>{KINDS[regret.kind].icon}</div>
        {big(`-${regret.lost}`)}
        {note(<>{tx(`الجولة ${regret.week}: `, `Gameweek ${regret.week}: `)}{tx(...tellRegret(regret, true))}</>)}
      </> }] : []),
      ...(victim ? [{ key: 'rival', look: 'night' as const, body: <>
        {[
          ...(victim.winA > victim.winB ? [{ d: victim, label: tx('ضحيتك المفضلة', 'Your favourite victim') }] : []),
          ...(nemesis.winA < nemesis.winB ? [{ d: nemesis, label: tx('عقدتك', 'Your nemesis') }] : []),
        ].map(({ d, label }) => (
          <div key={label} className="flex flex-col items-center gap-2 animate-[rise_.6s_ease-out_both]">
            <p className="text-xl font-semibold">{label}</p>
            <PlayerAvatar player={d.o.player} size="lg" />
            <p className="font-display text-3xl">{name(d.o)}</p>
            <p className="text-lg">{tx('فزت', 'Won')} <span className="num text-4xl text-[#C8FF3D]">{d.winA}</span> {tx('وخسرت', 'and lost')} <span className="num text-4xl text-[#FF7A6B]">{d.winB}</span></p>
          </div>
        ))}
        {victim.winA <= victim.winB && nemesis.winA >= nemesis.winB && head(tx('متعادل مع الجميع', 'Level with everyone'))}
      </> }] : []),
      ...(card ? [{ key: 'card', look: 'night' as const, stay: true, body: <>
        {lead(tx('وهذه بطاقتك', 'And this is your card'))}
        <PlayerCard card={card} share className="w-[min(16rem,42vh)]" />
        <Link href="/wrapped" className="btn bg-white/10 hover:bg-white/20">{tx('شاهد قصة لاعب آخر', 'Watch someone else’s')}</Link>
      </> }] : []),
    ];
  }

  if (!m || !slide) {
    return <div className="text-center py-16"><Link href="/wrapped" className="btn-lime">{tx('اختر لاعباً', 'Pick a manager')}</Link></div>;
  }

  // Holding pauses, a short tap turns the page.
  const zone = (step: number, label: string) => (
    <button
      aria-label={label}
      onPointerDown={() => { pressed.current = Date.now(); setPaused(true); }}
      onPointerUp={() => setPaused(false)}
      onPointerLeave={() => setPaused(false)}
      onPointerCancel={() => setPaused(false)}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => { if (!pressed.current || Date.now() - pressed.current < 350) go(step); pressed.current = 0; }}
      className={`select-none touch-manipulation focus-visible:ring-inset ${step > 0 ? 'flex-[2]' : 'flex-1'}`}
    />
  );

  return (
    <div role="dialog" aria-modal="true" aria-label={tx(`شريط موسم ${name(m)}`, `${name(m)} wrapped`)} className={`fixed inset-0 z-50 transition-colors duration-500 ${LOOK[slide.look]}`}>
      <div className="relative h-full max-w-lg mx-auto flex flex-col pt-[max(0.75rem,env(safe-area-inset-top))] pb-[env(safe-area-inset-bottom)]">
        <div className="flex gap-1 px-3" aria-hidden>
          {slides.map((s, i) => (
            <span key={s.key} className="flex-1 h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'color-mix(in srgb, currentColor 25%, transparent)' }}>
              <span
                key={i === at ? `on-${at}` : 'off'}
                className="block h-full bg-current"
                style={i === at && !s.stay
                  ? { animation: `fill ${SECONDS}s linear both`, animationPlayState: paused ? 'paused' : 'running' }
                  : { width: i <= at ? '100%' : 0 }}
              />
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between px-3 pt-2 relative z-20">
          <span className="text-sm font-semibold">{name(m)}</span>
          <Link href="/wrapped" className="btn !px-3 text-2xl" aria-label={tx('إغلاق', 'Close')}>×</Link>
        </div>
        <div key={slide.key} className={`flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-5 px-6 pb-8 ${slide.stay ? 'relative z-20 overflow-y-auto' : ''}`} aria-live="polite">
          {slide.body}
        </div>
        <div className="absolute inset-0 top-14 z-10 flex">
          {zone(-1, tx('السابق', 'Back'))}
          {zone(1, tx('التالي', 'Next'))}
        </div>
      </div>
    </div>
  );
}
