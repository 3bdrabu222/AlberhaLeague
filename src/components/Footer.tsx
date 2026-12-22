'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { league, managersAr, SEASON_WEEKS, WEEKS, managers } from '@/utils/league';

export default function Footer() {
  const { tx } = useLanguage();
  const [local, setLocal] = useState(false);
  const [scout, setScout] = useState(false);
  useEffect(() => {
    setLocal(window.location.hostname === 'localhost');
    setScout(window.location.hostname === 'localhost' || localStorage.getItem('scout-link') === '1');
  }, []);
  return (
    <footer className="border-t border-line mt-8">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-6 flex flex-wrap justify-between gap-2 text-sm text-mute">
        <span>{league.name}{tx('،', ',')} {tx(`موسم ${league.season}`, `Season ${league.season}`)}</span>
        {local && <Link href="/admin" className="font-semibold text-lime">{tx('لوحة الإدارة', 'Admin')}</Link>}
        {scout && <Link href="/scout" className="font-semibold text-lime">{tx('مستشاري', 'My scout')}</Link>}
        <span>
          {tx(
            `${managersAr(managers.length)}، الجولة ${WEEKS} من ${SEASON_WEEKS}`,
            `${managers.length} managers, gameweek ${WEEKS} of ${SEASON_WEEKS}`
          )}
        </span>
      </div>
    </footer>
  );
}
