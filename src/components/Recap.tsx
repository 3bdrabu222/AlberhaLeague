'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  WEEKS, chipPlays, losersOf, managers, movement, pointsAr, pointsEn, weekGrossAvg, weeks, winnersOf,
} from '@/utils/league';

/** Auto-written gameweek report, ready for the group chat. */
export default function Recap({ week = WEEKS }: { week?: number }) {
  const { tx, translatePlayerName, translateChipName } = useLanguage();
  const [copied, setCopied] = useState(false);

  const name = (id: number) => translatePlayerName(managers.find((m) => m.player.id === id)!.player.name);
  const names = (ids: number[]) => ids.map(name).join(tx(' و', ' & '));
  const pts = (n: number) => tx(pointsAr(n), pointsEn(n));

  const win = winnersOf(week);
  const low = losersOf(week);
  const second = weeks[week - 1].find((e) => e.rank > 1);
  const margin = win.length === 1 && second ? win[0].net - second.net : 0;
  const table = [...managers].sort((a, b) => a.ranks[week - 1] - b.ranks[week - 1]);
  const climber = [...managers].sort((a, b) => movement(b, week) - movement(a, week))[0];
  const faller = [...managers].sort((a, b) => movement(a, week) - movement(b, week))[0];
  const chips = chipPlays.filter((c) => c.week === week);
  const gap = table[0].cum[week - 1] - table[1].cum[week - 1];

  const lines = [
    tx(`🏁 *تقرير الجولة ${week}*`, `🏁 *Gameweek ${week} report*`),
    '',
    `🏆 ${names(win.map((e) => e.id))}: ${pts(win[0].net)}` +
      (margin >= 15
        ? tx(`، والفارق عن الثاني ${pointsAr(margin)}. جولة من طرف واحد!`, `, ${margin} clear of second. No contest!`)
        : margin > 0 ? tx(`، بفارق ${pointsAr(margin)} فقط`, `, by just ${margin}`) : ''),
    `🥄 ${tx('الملعقة الخشبية', 'Wooden spoon')}: ${names(low.map((e) => e.id))} (${low[0].net})`,
    `📊 ${tx('متوسط الجولة', 'Average')}: ${Math.round(weekGrossAvg[week - 1])}`,
    ...(movement(climber, week) > 0
      ? [`🚀 ${tx('أكبر صعود', 'Biggest climb')}: ${name(climber.player.id)} (${climber.ranks[week - 2]} ← ${climber.ranks[week - 1]})`.replace('←', tx('←', '→'))]
      : []),
    ...(movement(faller, week) < 0
      ? [`📉 ${tx('أكبر هبوط', 'Biggest drop')}: ${name(faller.player.id)} (${faller.ranks[week - 2]} ← ${faller.ranks[week - 1]})`.replace('←', tx('←', '→'))]
      : []),
    ...chips.map((c) =>
      `🎮 ${name(c.id)}: ${translateChipName(c.chip)}، ${c.net} ${
        c.gain >= 15 ? tx('🔥 ضربة معلم', '🔥 masterstroke') : c.gain < 0 ? tx('😬 راحت على الفاضي', '😬 wasted') : tx('👌 لا بأس', '👌 decent')
      }`.replace('،', tx('،', ','))
    ),
    '',
    tx('*الترتيب*', '*Table*'),
    ...table.map((m) => `${m.ranks[week - 1]}. ${name(m.player.id)} ${m.cum[week - 1]}`),
    '',
    gap > 0
      ? tx(`الفارق في الصدارة: ${pointsAr(gap)}`, `Gap at the top: ${pointsEn(gap)}`)
      : tx('الصدارة بالتساوي! 🔥', 'Level at the top! 🔥'),
  ];
  const text = lines.join('\n');

  const share = () => window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="card flex flex-col gap-4">
      <h2 className="title">{tx('تقرير الجولة للقروب', 'Report for the group chat')}</h2>
      <div className="rounded-lg bg-raise p-4 text-sm leading-7 whitespace-pre-line max-h-80 overflow-y-auto" tabIndex={0}>
        {text.replace(/\*/g, '')}
      </div>
      <div className="flex gap-2">
        <button onClick={share} className="btn-lime flex-1">{tx('أرسل على واتساب', 'Send on WhatsApp')}</button>
        <button onClick={copy} className="btn-quiet" aria-live="polite">{copied ? tx('تم النسخ', 'Copied') : tx('انسخ النص', 'Copy text')}</button>
      </div>
    </section>
  );
}
