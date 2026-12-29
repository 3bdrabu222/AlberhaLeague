'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { PageTitle } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import { SEASON_WEEKS, WEEKS, managers, weeksAr, weeksEn } from '@/utils/league';

export default function WrappedHome() {
  const { tx, translatePlayerName } = useLanguage();
  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{tx('شريط الموسم', 'Season wrapped')}</PageTitle>
        <p className="text-mute mt-1">
          {WEEKS >= SEASON_WEEKS
            ? tx('الموسم كله في دقيقة. اختر اللاعب.', 'The whole season in a minute. Pick a manager.')
            : tx(`قصة كل لاعب بعد ${weeksAr(WEEKS)}، وتتجدد مع كل جولة. اختر اللاعب.`, `Each manager’s story after ${weeksEn(WEEKS)}, refreshed every week. Pick a manager.`)}
        </p>
      </div>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {managers.map((m) => (
          <li key={m.player.id}>
            <Link href={`/wrapped/${m.player.id}`} className="card h-full flex flex-col items-center text-center gap-3 hover:border-lime">
              <span className="rounded-full p-1 bg-gradient-to-tr from-gold via-down to-lime"><PlayerAvatar player={m.player} size="lg" className="!border-ground" /></span>
              <span className="font-bold">{translatePlayerName(m.player.name)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
