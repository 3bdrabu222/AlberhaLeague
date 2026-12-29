'use client';

import { ReactNode, useEffect, useLayoutEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import BlurText from '@/components/reactbits/BlurText';
import ClickSpark from '@/components/reactbits/ClickSpark';
import CountUp from '@/components/reactbits/CountUp';
import { useTheme } from '@/contexts/ThemeContext';

/* The site's effects. The pieces come from React Bits (reactbits.dev); see reactbits/LICENSE.md. */

const LightRays = dynamic(() => import('@/components/reactbits/LightRays'), { ssr: false });

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Page heading that comes into focus word by word. Never by letter: Arabic letters join. */
export function PageTitle({ children, className = '' }: { children: string; className?: string }) {
  return (
    <h1 className={`title-page ${className}`}>
      <BlurText text={children} delay={70} distance={18} blur={8} trigger="load" />
    </h1>
  );
}

/** A number that rolls like a scoreboard, from `from` first and from its last value after that. */
export function Score({ value, from, decimals, plus }: { value: number; from?: number; decimals?: number; plus?: boolean }) {
  return <CountUp to={value} from={from ?? 0} decimals={decimals} mode="roll" easing="expo" duration={1.1} prefix={plus && value > 0 ? '+' : ''} />;
}

/** Floodlights behind every page and a spark under every tap. */
export function Stadium({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { theme } = useTheme();
  // Phones get the lights coming on, then a still picture, to spare the battery.
  const [moving, setMoving] = useState<boolean | null>(null);
  useEffect(() => setMoving(matchMedia('(hover: hover)').matches && !still()), []);
  const quiet = pathname.startsWith('/admin');
  const light = theme === 'light';

  return (
    <ClickSpark
      className="overflow-x-clip min-h-screen flex flex-col pb-16 md:pb-0"
      sparkColor={light ? ['#157038', '#925E04'] : ['#C8FF3D', '#FFC83D']}
      sparkSize={9}
      sparkRadius={22}
      duration={420}
      disabled={quiet}
    >
      {moving !== null && !quiet && (
        <div className="fixed inset-x-0 top-0 h-screen -z-10 pointer-events-none" aria-hidden>
          <LightRays
            raysColor={light ? '#157038' : '#D9FF8A'}
            raysSpeed={moving ? 0.5 : 0}
            lightSpread={1.4}
            rayLength={2.2}
            raySharpness={0.7}
            glow={0.9}
            atmosphere={0}
            intensity={light ? 0.9 : 1}
            opacity={light ? 0.4 : 0.62}
            mouseInfluence={0.06}
            cursorShadow={false}
            lightMode={light}
            maxDevicePixelRatio={1}
          />
        </div>
      )}
      <CardEffects key={pathname} />
      {children}
    </ClickSpark>
  );
}

let firstPage = true;

/**
 * Cards rise as they scroll into view, `data-bar` bars fill up, and the pointer lights the card under it.
 * One listener for the whole page (after React Bits' AnimatedContent and SpotlightCard) instead of one per card.
 */
function CardEffects() {
  useBeforePaint(() => {
    if (still()) return;
    const first = firstPage;
    firstPage = false;
    const waiting = new Map<Element, Animation>();
    const seen = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e, i) => {
        const run = waiting.get(e.target);
        if (run) { run.effect?.updateTiming({ delay: i * 60 }); run.play(); }
        waiting.delete(e.target);
        seen.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px' });

    const hold = (el: Element, frames: Keyframe[], duration: number) => {
      const run = el.animate(frames, { duration, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
      run.pause();
      waiting.set(el, run);
      seen.observe(el);
    };
    document.querySelectorAll('main .card, main [data-reveal]').forEach((el) => {
      if (el.parentElement?.closest('.card')) return;
      // What the server already showed on the first page stays put.
      if (first && el.getBoundingClientRect().top < innerHeight) return;
      hold(el, [{ opacity: 0, transform: 'translateY(32px) scale(.98)' }, { opacity: 1, transform: 'none' }], 650);
    });
    document.querySelectorAll('main [data-bar]').forEach((el) => hold(el, [{ width: 0 }, {}], 900));

    return () => { seen.disconnect(); waiting.forEach((run) => run.cancel()); };
  }, []);

  useEffect(() => {
    if (!matchMedia('(hover: hover)').matches) return;
    const move = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.<HTMLElement>('.card');
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - box.left}px`);
      card.style.setProperty('--my', `${e.clientY - box.top}px`);
    };
    addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, []);

  return null;
}
