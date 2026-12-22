'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import { SEASON_WEEKS, WEEKS, managers } from '@/utils/league';

/** Call the next gameweek and post it to the group, where everyone can hold you to it. */
export default function Predict() {
  const { tx, translatePlayerName } = useLanguage();
  const [win, setWin] = useState<number | null>(null);
  const [last, setLast] = useState<number | null>(null);
  const next = WEEKS + 1;
  if (next > SEASON_WEEKS) return null;

  const name = (id: number) => translatePlayerName(managers.find((m) => m.player.id === id)!.player.name);
  const ready = win !== null && last !== null;

  const send = () => {
    if (!ready) return;
    const text = [
      tx(`🔮 *توقعي للجولة ${next}*`, `🔮 *My gameweek ${next} call*`),
      `🏆 ${tx('البطل', 'Winner')}: ${name(win)}`,
      `🥄 ${tx('الأخير', 'Last')}: ${name(last)}`,
      '',
      tx('وأنتم، ما توقعاتكم؟', 'What’s yours?'),
      window.location.origin,
    ].join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const row = (label: string, value: number | null, other: number | null, set: (id: number) => void) => (
    <fieldset>
      <legend className="font-semibold mb-2">{label}</legend>
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
        {managers.map((m) => (
          <button
            key={m.player.id}
            onClick={() => set(m.player.id)}
            disabled={other === m.player.id}
            aria-pressed={value === m.player.id}
            className={`flex flex-col items-center gap-1 rounded-lg border-2 p-2 text-xs font-semibold transition-colors disabled:opacity-30 ${value === m.player.id ? 'border-lime bg-raise' : 'border-transparent hover:bg-raise'}`}
          >
            <PlayerAvatar player={m.player} />
            {translatePlayerName(m.player.name)}
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <section className="card space-y-5">
      <div>
        <h2 className="title">{tx(`توقّع الجولة ${next}`, `Call gameweek ${next}`)}</h2>
        <p className="text-sm text-mute">{tx('اختر البطل والأخير، ثم أرسل توقعك للقروب قبل بداية الجولة.', 'Pick first and last, then post it to the group before kick-off.')}</p>
      </div>
      {row(tx('من سيفوز بالجولة؟', 'Who wins it?'), win, last, setWin)}
      {row(tx('من سيأخذ الملعقة الخشبية؟', 'Who gets the wooden spoon?'), last, win, setLast)}
      <button onClick={send} disabled={!ready} className="btn-lime w-full sm:w-auto disabled:opacity-40">
        {tx('أرسل توقعي على واتساب', 'Send my call on WhatsApp')}
      </button>
    </section>
  );
}
