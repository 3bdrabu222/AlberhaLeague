'use client';

import { useLanguage } from '@/contexts/LanguageContext';
import { Chip } from '@/utils/league';

export function Move({ by }: { by: number }) {
  const { tx } = useLanguage();
  if (!by) return <span className="text-mute" aria-label={tx('ثابت', 'No change')}>–</span>;
  return (
    <span className={`num text-base ${by > 0 ? 'text-up' : 'text-down'}`} aria-label={by > 0 ? tx(`صعد ${by}`, `Up ${by}`) : tx(`هبط ${-by}`, `Down ${-by}`)}>
      {by > 0 ? '▲' : '▼'}{Math.abs(by)}
    </span>
  );
}

const CHIP_ICON: Record<Chip, string> = { Wildcard: '🃏', 'Bench Boost': '💪', 'Free Hit': '🎯', 'Triple Captain': '👑' };

export function ChipTag({ chip, faded }: { chip: Chip; faded?: boolean }) {
  const { translateChipName } = useLanguage();
  return (
    <span className={`inline-flex items-center gap-1 rounded-md bg-raise px-2 py-1 text-xs font-semibold whitespace-nowrap ${faded ? 'opacity-40 line-through' : ''}`}>
      <span aria-hidden>{CHIP_ICON[chip]}</span>
      {translateChipName(chip)}
    </span>
  );
}
