'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import { LAST_POINTS, PredictData, WIN_POINTS, scoreCall, standings } from '@/utils/predictions';
import { SEASON_WEEKS, WEEKS, managers } from '@/utils/league';

const REMEMBER = 'predict-me';
/** Phones with an Arabic keyboard type ٠-٩. */
const digits = (v: string) => v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/\D/g, '').slice(0, 8);

/** Call the next gameweek. With the online store the site keeps score; without it, calls go to the group on WhatsApp. */
export default function Predict({ open }: { open: boolean }) {
  const { tx, translatePlayerName } = useLanguage();
  const [data, setData] = useState<PredictData | null>(null);
  const [me, setMe] = useState<number | null>(null);
  const [pin, setPin] = useState('');
  const [win, setWin] = useState<number | null>(null);
  const [last, setLast] = useState<number | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState('');
  const next = WEEKS + 1;

  const load = useCallback(() => fetch('/api/predict', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then(setData).catch(() => setData(null)), []);
  useEffect(() => {
    load();
    try {
      const saved = JSON.parse(localStorage.getItem(REMEMBER) || 'null');
      if (managers.some((m) => m.player.id === saved?.id)) { setMe(saved.id); setPin(digits(String(saved.pin))); }
    } catch { /* nothing remembered */ }
  }, [load]);

  const online = !!data?.enabled;
  const closed = online ? data!.closed : open;
  const name = (id: number) => { const m = managers.find((x) => x.player.id === id); return m ? translatePlayerName(m.player.name) : '؟'; };
  const board = online ? standings(data!.calls) : [];
  const coming = online ? data!.calls[next] : undefined;
  const lastCalls = online ? data!.calls[WEEKS] : undefined;
  const canCall = !closed && next <= SEASON_WEEKS;
  if (!canCall && !board.length && !coming) return null;

  const ready = win !== null && last !== null && (!online || (me !== null && pin.length >= 4));

  const whatsapp = () => {
    if (win === null || last === null) return;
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

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || state === 'saving') return;
    if (!online) return whatsapp();
    setState('saving');
    setError('');
    const res = await fetch('/api/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: me, pin, win, last }) }).catch(() => null);
    if (res?.ok) {
      localStorage.setItem(REMEMBER, JSON.stringify({ id: me, pin }));
      setState('saved');
      load();
      return;
    }
    const code = (await res?.json().catch(() => null))?.error;
    setState('idle');
    setError(
      code === 'wrong-pin' ? tx('الرقم السري غير صحيح لهذا اللاعب.', 'That PIN does not match this manager.')
        : code === 'wait' ? tx('محاولات كثيرة. انتظر ربع ساعة ثم حاول.', 'Too many tries. Wait 15 minutes and try again.')
          : code === 'closed' ? tx('أُغلقت التوقعات، فالجولة بدأت.', 'Calls are closed, the gameweek has started.')
            : tx('لم يُحفظ التوقع. تأكد من الإنترنت وحاول مرة أخرى.', 'Your call was not saved. Check your connection and try again.')
    );
    if (code === 'closed') load();
  };

  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setState('idle'); setError(''); };
  const row = (label: string, value: number | null, other: number | null, set: (id: number) => void) => (
    <fieldset>
      <legend className="font-semibold mb-2">{label}</legend>
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
        {managers.map((m) => (
          <button
            key={m.player.id}
            type="button"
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

  const callList = (week: number, calls: NonNullable<typeof coming>) => (
    <div>
      <h3 className="font-bold mb-1">{week > WEEKS ? tx(`توقعات الجولة ${week}`, `Gameweek ${week} calls`) : tx(`من أصاب في الجولة ${week}؟`, `Who got gameweek ${week} right?`)}</h3>
      <ul>
        {Object.entries(calls).map(([id, c]) => {
          const s = week <= WEEKS ? scoreCall(week, c) : null;
          return (
            <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line last:border-0 py-2 text-sm">
              <span className="font-semibold w-28">{name(Number(id))}</span>
              <span className={s?.win ? 'text-up font-semibold' : s ? 'text-mute' : ''}>🏆 {name(c.win)}{s?.win && ' ✓'}</span>
              <span className={s?.last ? 'text-up font-semibold' : s ? 'text-mute' : ''}>🥄 {name(c.last)}{s?.last && ' ✓'}</span>
              {s && <span className="num text-xl ms-auto">+{s.points}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <section className="card space-y-5">
      <div>
        <h2 className="title">{canCall ? tx(`توقّع الجولة ${next}`, `Call gameweek ${next}`) : tx('سجل المتنبئين', 'The fortune tellers')}</h2>
        {canCall && (
          <p className="text-sm text-mute">
            {online
              ? tx(`البطل الصحيح بـ${WIN_POINTS} نقاط، والأخير الصحيح بنقطتين. التوقعات سرية حتى بداية الجولة، ويمكنك تغيير توقعك قبلها.`, `${WIN_POINTS} points for the winner, ${LAST_POINTS} for last place. Calls stay secret until the deadline, and you can change yours before then.`)
              : tx('اختر البطل والأخير، ثم أرسل توقعك للقروب قبل بداية الجولة.', 'Pick first and last, then post it to the group before kick-off.')}
          </p>
        )}
        {canCall && online && data!.deadline && (
          <p className="text-sm font-semibold mt-1">
            {tx('آخر موعد:', 'Deadline:')} {new Date(data!.deadline).toLocaleString(tx('ar-u-nu-latn-ca-gregory', 'en-GB'), { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}
          </p>
        )}
      </div>

      {canCall && (
        <form onSubmit={save} className="space-y-5">
          {online && row(tx('من أنت؟', 'Who are you?'), me, null, change((id: number) => { setMe(id); setPin(''); }))}
          {row(tx('من سيفوز بالجولة؟', 'Who wins it?'), win, last, change(setWin))}
          {row(tx('من سيأخذ الملعقة الخشبية؟', 'Who gets the wooden spoon?'), last, win, change(setLast))}
          {online && me !== null && (
            <label className="block max-w-sm">
              <span className="font-semibold">{data!.known.includes(me) ? tx('رقمك السري', 'Your PIN') : tx('اختر رقماً سرياً لك (من 4 إلى 8 أرقام)', 'Choose a PIN (4 to 8 digits)')}</span>
              <input
                value={pin}
                onChange={(e) => { setPin(digits(e.target.value)); setState('idle'); setError(''); }}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                className="input-field num mt-2 text-xl tracking-widest"
              />
              {!data!.known.includes(me) && <span className="block text-sm text-mute mt-1">{tx('حتى لا يتوقع أحد باسمك. لا تستخدم رقم بطاقة أو جوال.', 'So nobody can call in your name. Don’t reuse a bank or phone PIN.')}</span>}
            </label>
          )}
          <p role="status" className={`text-sm font-semibold ${error ? 'text-down' : 'text-up'} ${error || state === 'saved' ? '' : 'hidden'}`}>{error || tx('تم حفظ توقعك ✓', 'Your call is saved ✓')}</p>
          <div className="flex flex-wrap gap-2">
            {state !== 'saved' && (
              <button disabled={!ready || state === 'saving'} className="btn-lime w-full sm:w-auto disabled:opacity-40">
                {!online ? tx('أرسل توقعي على واتساب', 'Send my call on WhatsApp') : state === 'saving' ? tx('يحفظ...', 'Saving...') : data!.made.includes(me!) ? tx('غيّر توقعي', 'Change my call') : tx('احفظ توقعي', 'Save my call')}
              </button>
            )}
            {online && state === 'saved' && <button type="button" onClick={whatsapp} className="btn-quiet">{tx('أخبر القروب على واتساب', 'Tell the group on WhatsApp')}</button>}
          </div>
          {online && data!.made.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-mute">
              {tx('توقّعوا حتى الآن:', 'Called so far:')}
              {data!.made.map((id) => { const m = managers.find((x) => x.player.id === id); return m && <span key={id} title={name(id)}><PlayerAvatar player={m.player} size="xs" /><span className="sr-only">{name(id)}</span></span>; })}
            </div>
          )}
        </form>
      )}

      {coming && callList(next, coming)}

      {board.length > 0 && (
        <div>
          <h3 className="font-bold mb-1">{tx('ترتيب المتنبئين', 'Fortune teller table')}</h3>
          <ol>
            {board.map((r, i) => (
              <li key={r.m.player.id} className="flex items-center gap-3 border-b border-line last:border-0 py-2">
                <span className="num text-xl w-6 text-center text-mute">{1 + board.filter((o) => o.points > r.points).length}</span>
                <PlayerAvatar player={r.m.player} size="xs" />
                <span className="flex-1 min-w-0 text-sm font-semibold">{name(r.m.player.id)}{i === 0 && r.points > 0 && ' 🔮'}</span>
                <span className="text-xs sm:text-sm text-mute"><span aria-hidden>🏆</span> <span className="num">{r.wins}/{r.calls}</span> <span aria-hidden>🥄</span> <span className="num">{r.lasts}/{r.calls}</span></span>
                <span className="num text-3xl text-lime w-10 text-end">{r.points}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {lastCalls && callList(WEEKS, lastCalls)}
    </section>
  );
}
