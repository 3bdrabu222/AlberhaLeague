'use client';

import { useEffect, useRef, useState } from 'react';
import { Player } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

const SIZES = { xs: 'w-8 h-8 text-sm', sm: 'w-10 h-10 text-base', md: 'w-14 h-14 text-xl', lg: 'w-20 h-20 text-3xl', xl: 'w-28 h-28 text-5xl' };

interface Props {
  player: Player;
  size?: keyof typeof SIZES;
  className?: string;
}

/** Photo from /public/players/player-{id}.jpg or .png, else the first letter of the name. */
export default function PlayerAvatar({ player, size = 'sm', className = '' }: Props) {
  const { translatePlayerName } = useLanguage();
  const [attempt, setAttempt] = useState(0);
  const img = useRef<HTMLImageElement>(null);

  // A photo can fail before React attaches onError, so check once on mount too.
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth === 0) setAttempt(attempt + 1);
  }, [attempt]);

  return (
    <span className={`shrink-0 inline-flex items-center justify-center rounded-full overflow-hidden bg-raise border-2 border-line ${SIZES[size]} ${className}`}>
      {attempt < 2 ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={img}
          key={attempt}
          src={`/players/player-${player.id}.${attempt === 0 ? 'jpg' : 'png'}`}
          alt=""
          className="w-full h-full object-cover"
          onError={() => setAttempt(attempt + 1)}
        />
      ) : (
        <span className="font-display leading-none text-[0.8em]">{translatePlayerName(player.name).split(' ').slice(0, 2).map((w) => w.charAt(0)).join(' ')}</span>
      )}
    </span>
  );
}
