'use client';

import { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import PastSeasons from '@/components/PastSeasons';
import { PageTitle } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import { WEEKS, league, managers } from '@/utils/league';

/** Until the first gameweek is saved there is nothing to chart, so show the line-up of managers. */
export default function SeasonGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { tx, translatePlayerName } = useLanguage();
  if (WEEKS > 0 || pathname.startsWith('/admin') || pathname === '/scout' || pathname === '/live') return <>{children}</>;

  return (
    <div className="space-y-6">
      <div className="text-center py-6">
        <PageTitle>{tx(`موسم ${league.season} على وشك البداية`, `Season ${league.season} is about to start`)}</PageTitle>
        <p className="text-mute mt-1">{tx('الكل على خط الانطلاق. تظهر النتائج بعد الجولة الأولى.', 'Everyone is on the start line. Results appear after gameweek 1.')}</p>
      </div>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {managers.map((m) => (
          <li key={m.player.id} className="card flex flex-col items-center text-center gap-2">
            <PlayerAvatar player={m.player} size="lg" />
            <span className="font-bold">{translatePlayerName(m.player.name)}</span>
            <span className="text-sm text-mute">{m.player.teamName}</span>
          </li>
        ))}
      </ul>
      <PastSeasons />
    </div>
  );
}
