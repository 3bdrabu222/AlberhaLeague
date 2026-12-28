'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLive } from '@/contexts/LiveContext';

/** What is happening in the gameweek, in a few words. */
export function useLiveStatus() {
  const { tx } = useLanguage();
  const { data, playing, over } = useLive();
  if (playing) return tx('مباشر الآن', 'Live now');
  if (data?.settled) return tx('نتيجة نهائية', 'Final');
  if (over) return tx('انتهت المباريات، وننتظر اعتماد النتيجة رسمياً', 'Matches over, waiting for the official result');
  return data?.fixtures?.some((f) => f.phase !== 'waiting') ? tx('بين المباريات', 'Between matches') : tx('لم تبدأ المباريات بعد', 'Matches have not started');
}

/** Link to the live page; only there while a gameweek is running. */
export default function LiveBar({ note }: { note?: string }) {
  const { tx } = useLanguage();
  const { data, open, playing, failed } = useLive();
  const status = useLiveStatus();
  if (!open || !data) return null;
  return (
    <Link href="/live" className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border-2 bg-panel px-4 py-3 hover:bg-raise ${playing ? 'border-down' : 'border-line'}`}>
      <span className={`inline-flex items-center gap-2 font-bold ${playing ? 'text-down' : ''}`}>
        {playing && <span className="w-2.5 h-2.5 rounded-full bg-down animate-pulse" aria-hidden />}
        {tx(`الجولة ${data.week}:`, `Gameweek ${data.week}:`)} {status}
      </span>
      <span className="text-sm text-mute">
        {note ?? <>{tx('آخر تحديث', 'Updated')} <span className="num">{new Date(data.updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></>}
        {!note && failed && <span className="text-gold"> {tx('(تعذّر آخر تحديث، وسأعيد المحاولة)', '(last update failed, retrying)')}</span>}
      </span>
      <span className="ms-auto text-lime font-semibold text-sm">{tx('التشكيلات والتفاصيل', 'Lineups and details')}</span>
    </Link>
  );
}
