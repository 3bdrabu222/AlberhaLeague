'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import SquadView from '@/components/SquadView';
import { getManager, weeks } from '@/utils/league';
import { getSquad } from '@/utils/squads';

/** Captain picks side by side, and any manager's full lineup. */
export default function WeekSquads({ week }: { week: number }) {
  const { tx, translatePlayerName } = useLanguage();
  const [picked, setPicked] = useState<number | null>(null);
  const rows = weeks[week - 1];
  const active = rows.some((e) => e.id === picked) ? picked! : rows[0].id;
  if (!rows.some((e) => getSquad(e.id, week))) return null;

  return (
    <section className="card">
      <h2 className="title">{tx('التشكيلات والكباتن', 'Lineups and captains')}</h2>
      <p className="text-sm text-mute mb-4">{tx('تحت كل اسم الكابتن ونقاطه. اختر لاعباً لترى تشكيلته.', 'Each name shows their captain and points. Pick a manager to see the lineup.')}</p>
      <div className="grid lg:grid-cols-[17rem_1fr] gap-4 items-start">
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
          {rows.map((e) => {
            const captain = getSquad(e.id, week)?.captain;
            return (
              <button
                key={e.id}
                onClick={() => setPicked(e.id)}
                aria-pressed={active === e.id}
                className={`flex items-center gap-2 rounded-lg border-2 p-2 text-start min-w-0 ${active === e.id ? 'border-lime bg-raise' : 'border-line hover:bg-raise'}`}
              >
                <PlayerAvatar player={getManager(e.id)!.player} size="xs" />
                <span className="flex-1 min-w-0">
                  <span className="block text-xs sm:text-sm font-bold truncate">{translatePlayerName(getManager(e.id)!.player.name)}</span>
                  <span className="block text-xs text-mute truncate">{captain ? captain.name : '–'}</span>
                </span>
                {captain && <span className="num text-xl">{captain.points * Math.max(1, captain.mult)}</span>}
              </button>
            );
          })}
        </div>
        <SquadView managerId={active} week={week} />
      </div>
    </section>
  );
}
