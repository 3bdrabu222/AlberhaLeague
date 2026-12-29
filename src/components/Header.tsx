'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ShinyText from '@/components/reactbits/ShinyText';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLive } from '@/contexts/LiveContext';
import { league } from '@/utils/league';

const ICONS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  table: 'M4 6h16M4 12h16M4 18h10',
  week: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  award: 'M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v4M8 21h8M9 18h6',
  duel: 'M8 4L4 8l4 4M4 8h14M16 12l4 4-4 4M20 16H6',
  stats: 'M5 20v-7M12 20V4M19 20v-11',
};

export default function Header() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, tx } = useLanguage();
  const { open, playing, over } = useLive();

  const words = league.name.split(' ');
  const lastWord = words.length > 1 ? words[words.length - 1] : league.name;
  const firstWords = words.slice(0, -1).join(' ');

  const nav = [
    { path: '/', name: tx('السباق', 'Race'), icon: ICONS.home },
    { path: '/rankings', name: tx('الترتيب', 'Table'), icon: ICONS.table },
    { path: '/weekly', name: tx('الجولات', 'Weeks'), icon: ICONS.week },
    { path: '/awards', name: tx('الألقاب', 'Awards'), icon: ICONS.award },
    { path: '/compare', name: tx('المواجهات', 'Duels'), icon: ICONS.duel },
    { path: '/stats', name: tx('الأرقام', 'Stats'), icon: ICONS.stats },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-ground/95 backdrop-blur border-b border-line">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" dir="ltr" className="font-display text-2xl truncate min-w-0">
            {firstWords} <ShinyText text={lastWord} color={theme === 'light' ? '#157038' : '#C8FF3D'} shineColor={theme === 'light' ? '#6FCB92' : '#FFFFFF'} speed={1.6} delay={7} />
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {nav.map((n) => (
              <Link
                key={n.path}
                href={n.path}
                aria-current={pathname === n.path ? 'page' : undefined}
                className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  pathname === n.path ? 'bg-lime text-on-lime' : 'text-mute hover:text-ink hover:bg-raise'
                }`}
              >
                {n.name}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {/* From the deadline until the last match ends */}
            {open && !over && <Link href="/live" aria-current={pathname === '/live' ? 'page' : undefined} className={`btn !px-3 ${pathname === '/live' ? 'bg-lime text-on-lime' : 'bg-raise text-ink hover:bg-line'}`}>
              <span className={`w-2 h-2 rounded-full bg-down ${playing ? 'animate-pulse' : ''}`} aria-hidden />
              {tx('مباشر', 'Live')}
            </Link>}
            <button onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')} className="btn-quiet !px-3">
              {language === 'ar' ? 'EN' : 'عربي'}
            </button>
            <button
              onClick={toggleTheme}
              className="btn-quiet !px-3"
              aria-label={theme === 'light' ? tx('الوضع الداكن', 'Dark mode') : tx('الوضع الفاتح', 'Light mode')}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                {theme === 'light' ? (
                  <path d="M20.354 15.354A9 9 0 018.646 3.646 9 9 0 1020.354 15.354z" />
                ) : (
                  <path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.4 6.4l-.7-.7M6.3 6.3l-.7-.7m12.8 0l-.7.7M6.3 17.7l-.7.7M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Phones: thumb-reach tab bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-panel border-t border-line grid grid-cols-6 pb-[env(safe-area-inset-bottom)]">
        {nav.map((n) => (
          <Link
            key={n.path}
            href={n.path}
            aria-current={pathname === n.path ? 'page' : undefined}
            className={`h-16 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
              pathname === n.path ? 'text-lime' : 'text-mute'
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
              <path d={n.icon} />
            </svg>
            {n.name}
          </Link>
        ))}
      </nav>
    </>
  );
}
