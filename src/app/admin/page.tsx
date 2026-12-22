'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import { getPlayers, getTotalWeeks, getWeekData } from '@/utils/dataUtils';
import { CHIPS, SEASON_WEEKS } from '@/utils/league';

interface Row { points: string; chip: string; cost: string }
type Form = Record<number, Row>;
type Note = { tone: 'ok' | 'warn' | 'bad'; text: string } | null;

const SAVED = 'admin-saved-week';
const players = getPlayers();

/** Saved numbers of a gameweek as form text. Blank points mean the manager did not play. */
const load = (week: number): Form => {
  const saved = getWeekData(week);
  return Object.fromEntries(players.map((p) => {
    const e = saved.find((w) => w.playerId === p.id);
    return [p.id, { points: e ? String(e.points) : '', chip: e?.property || 'None', cost: String(Math.abs(e?.negatives || 0)) }];
  }));
};

export default function AdminPage() {
  const { tx } = useLanguage();
  const [local, setLocal] = useState<boolean | null>(null);
  useEffect(() => setLocal(['localhost', '127.0.0.1'].includes(window.location.hostname)), []);

  if (local === null) return null;
  if (!local) {
    return (
      <div className="card max-w-xl mx-auto text-center">
        <h1 className="title">{tx('الإدارة تعمل على جهازك فقط', 'Admin only runs on your computer')}</h1>
        <p className="text-mute mt-2">
          {tx('شغّل المشروع على جهازك بالأمر npm run dev ثم افتح localhost:3000/admin.', 'Run the project with npm run dev, then open localhost:3000/admin.')}
        </p>
      </div>
    );
  }
  return <Panel />;
}

function Panel() {
  const { language, tx, translatePlayerName, translateChipName } = useLanguage();
  const lastWeek = getTotalWeeks();
  const [week, setWeek] = useState(Math.min(lastWeek + 1, SEASON_WEEKS));
  const [form, setForm] = useState<Form>(() => load(week));
  const [busy, setBusy] = useState<'fetch' | 'save' | 'delete' | null>(null);
  const [note, setNote] = useState<Note>(null);
  const [savedWeek, setSavedWeek] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);

  const isNew = week > lastWeek;
  const before = load(week);
  const command = `git add src/data; git commit -m "GameWeek ${savedWeek}"; git push`;

  useEffect(() => {
    const saved = sessionStorage.getItem(SAVED);
    if (!saved) return;
    setSavedWeek(saved);
    sessionStorage.removeItem(SAVED);
  }, []);

  const open = (w: number) => {
    setWeek(w);
    setForm(load(w));
    setNote(null);
    setConfirming(false);
  };

  const edit = (id: number, change: Partial<Row>) => setForm((f) => ({ ...f, [id]: { ...f[id], ...change } }));

  const fetchOfficial = async () => {
    setBusy('fetch');
    setNote(null);
    try {
      const res = await fetch(`/api/gameweek?week=${week}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.status === 'upcoming') {
        const when = new Date(data.deadline).toLocaleString(language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
        setNote({ tone: 'warn', text: tx(`الجولة ${week} لم تبدأ بعد. موعد إغلاقها: ${when}`, `Gameweek ${week} has not started. Deadline: ${when}`) });
        return;
      }
      const rows = data.rows as { playerId: number; points: number; negatives: number; property: string }[];
      setForm(Object.fromEntries(players.map((p) => {
        const r = rows.find((x) => x.playerId === p.id);
        // No official team number: keep whatever was typed by hand.
        if (!r && !data.linked.includes(p.id)) return [p.id, form[p.id]];
        return [p.id, { points: r ? String(r.points) : '', chip: r?.property ?? 'None', cost: String(Math.abs(r?.negatives ?? 0)) }];
      })));
      setNote(data.status === 'final'
        ? { tone: 'ok', text: tx('وصلت النقاط النهائية. راجعها ثم احفظ.', 'Final points are in. Check them, then save.') }
        : { tone: 'warn', text: tx('وصلت النقاط، لكن الجولة لم تُعتمد رسمياً وقد تتغير. إن حفظت الآن فأعد الجلب والحفظ بعد اعتمادها.', 'Points are in, but the gameweek is not final and may change. If you save now, fetch and save again once it is.') });
    } catch (error) {
      setNote({ tone: 'bad', text: tx('تعذّر الوصول إلى موقع الفانتزي. حاول بعد قليل أو أدخل النقاط يدوياً.', 'Could not reach the FPL site. Try again shortly or type the points in.') + (error instanceof Error ? ` (${error.message})` : '') });
    } finally {
      setBusy(null);
    }
  };

  const post = async (body: object, kind: 'save' | 'delete') => {
    setBusy(kind);
    setNote(null);
    try {
      const res = await fetch('/api/gameweek', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      if (kind === 'save') sessionStorage.setItem(SAVED, String(week));
      window.location.reload();
    } catch (error) {
      setNote({ tone: 'bad', text: `${tx('لم يتم الحفظ', 'Nothing was saved')}: ${error instanceof Error ? error.message : ''}` });
      setBusy(null);
    }
  };

  const save = () => {
    const data = players
      .filter((p) => form[p.id].points.trim() !== '')
      .map((p) => ({
        playerId: p.id,
        playerName: p.name,
        teamName: p.teamName,
        points: Number(form[p.id].points),
        property: form[p.id].chip,
        negatives: -Math.abs(Number(form[p.id].cost)) || 0,
      }));
    post({ action: isNew ? 'add' : 'update', week, data }, 'save');
  };

  const missing = players.filter((p) => form[p.id].points.trim() === '');
  const seasonOver = lastWeek >= SEASON_WEEKS;
  const tones = { ok: 'border-up', warn: 'border-gold', bad: 'border-down' };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/season" className="btn-quiet float-end">{tx('إعدادات الدوري وموسم جديد', 'League settings and new season')}</Link>
        <Link href="/scout" className="btn-quiet float-end me-2">{tx('مستشاري', 'My scout')}</Link>
        <h1 className="title-page">{tx('لوحة الإدارة', 'Admin')}</h1>
        <p className="text-mute mt-1">{tx('اجلب الجولة، راجعها، احفظها. التشكيلات تُضاف تلقائياً مع الحفظ.', 'Fetch the gameweek, check it, save it. Lineups are added when you save.')}</p>
      </div>

      {savedWeek && (
        <section className="card !border-lime" role="status">
          <h2 className="title">{tx(`تم حفظ الجولة ${savedWeek}`, `Gameweek ${savedWeek} saved`)}</h2>
          <p className="text-sm text-mute mb-3">{tx('ليراها أصحابك في الموقع المنشور، نفّذ هذا الأمر في الطرفية:', 'To publish it for your friends, run this in the terminal:')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <code dir="ltr" className="flex-1 min-w-0 rounded-lg bg-raise px-3 py-3 text-sm text-left break-words">{command}</code>
            <button
              className="btn-lime"
              onClick={async () => { await navigator.clipboard.writeText(command); setCopied(true); }}
            >
              {copied ? tx('تم النسخ', 'Copied') : tx('انسخ الأمر', 'Copy')}
            </button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-8 sm:grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1.5" role="group" aria-label={tx('اختر الجولة', 'Choose gameweek')}>
        {Array.from({ length: lastWeek }, (_, i) => i + 1).map((w) => (
          <button key={w} onClick={() => open(w)} disabled={!!busy} aria-pressed={week === w} className={`h-11 rounded-lg font-score font-bold text-xl ${week === w ? 'bg-lime text-on-lime' : 'bg-panel border border-line text-mute hover:text-ink'}`}>{w}</button>
        ))}
        {!seasonOver && (
          <button onClick={() => open(lastWeek + 1)} disabled={!!busy} aria-pressed={isNew} className={`h-11 rounded-lg font-score font-bold text-xl border-2 border-dashed border-lime ${isNew ? 'bg-lime text-on-lime' : 'text-lime'}`} aria-label={tx(`أضف الجولة ${lastWeek + 1}`, `Add gameweek ${lastWeek + 1}`)}>
            <span dir="ltr">+{lastWeek + 1}</span>
          </button>
        )}
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="title">{isNew ? tx(`إضافة الجولة ${week}`, `Add gameweek ${week}`) : tx(`تعديل الجولة ${week}`, `Edit gameweek ${week}`)}</h2>
          <button onClick={fetchOfficial} disabled={!!busy} className="btn-lime disabled:opacity-50">
            {busy === 'fetch' ? tx('جارٍ الجلب...', 'Fetching...') : tx('اجلب من الموقع الرسمي', 'Fetch from the FPL site')}
          </button>
        </div>

        {note && <p role="status" className={`rounded-lg border-2 bg-raise p-3 mb-4 text-sm font-semibold ${tones[note.tone]}`}>{note.text}</p>}

        <ul>
          {players.map((p) => {
            const r = form[p.id];
            const was = before[p.id];
            const changed = !isNew && (r.points !== was.points || r.chip !== was.chip || Number(r.cost) !== Number(was.cost));
            const name = translatePlayerName(p.name);
            return (
              <li key={p.id} className="grid grid-cols-[1fr_4.5rem_4.5rem] sm:grid-cols-[1fr_6rem_10rem_6rem] items-end gap-x-2 gap-y-2 py-3 border-b border-line">
                <div className="col-span-3 sm:col-span-1 flex items-center gap-3 self-center">
                  <PlayerAvatar player={p} />
                  <div>
                    <div className="font-bold">{name}</div>
                    {changed && (
                      <div className="text-xs text-gold">
                        {tx('المحفوظ', 'Saved')}: <span className="num text-sm">{was.points || '–'}</span>
                        {was.chip !== r.chip && ` ${translateChipName(was.chip)}`}
                        {Number(was.cost) !== Number(r.cost) && <> <span className="num text-sm">-{was.cost}</span></>}
                      </div>
                    )}
                  </div>
                </div>
                <label className="text-xs text-mute sm:order-none order-2">
                  {tx('النقاط', 'Points')}
                  <input type="number" inputMode="numeric" value={r.points} onChange={(e) => edit(p.id, { points: e.target.value })} aria-label={`${tx('نقاط', 'Points,')} ${name}`} className={`input-field num text-center text-xl mt-1 ${changed ? '!border-gold' : ''}`} />
                </label>
                <label className="text-xs text-mute order-1 sm:order-none">
                  {tx('الخاصية', 'Chip')}
                  <select value={r.chip} onChange={(e) => edit(p.id, { chip: e.target.value })} aria-label={`${tx('خاصية', 'Chip,')} ${name}`} className="select text-sm mt-1 !min-h-[44px]">
                    {['None', ...CHIPS].map((c) => <option key={c} value={c}>{c === 'None' ? tx('بدون', 'None') : translateChipName(c)}</option>)}
                  </select>
                </label>
                <label className="text-xs text-mute order-3 sm:order-none">
                  {tx('خصم', 'Hit')}
                  <input type="number" inputMode="numeric" min={0} step={4} value={r.cost} onChange={(e) => edit(p.id, { cost: e.target.value })} aria-label={`${tx('خصم انتقالات', 'Transfer hit,')} ${name}`} className="input-field num text-center text-xl mt-1" />
                </label>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center gap-3 mt-5">
          <button onClick={save} disabled={!!busy || missing.length === players.length} className="btn-lime disabled:opacity-40">
            {busy === 'save' ? tx('جارٍ الحفظ وجلب التشكيلات...', 'Saving and getting lineups...') : tx(`احفظ الجولة ${week}`, `Save gameweek ${week}`)}
          </button>
          {missing.length > 0 && missing.length < players.length && (
            <span className="text-sm text-gold">
              {tx('بدون نقاط، وسيُحسب أنه لم يلعب', 'No points, will count as not playing')}: {missing.map((p) => translatePlayerName(p.name)).join(tx('، ', ', '))}
            </span>
          )}
        </div>
      </section>

      {!isNew && week === lastWeek && (
        <section className="card flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-mute">
            {confirming
              ? tx(`ستُحذف نتائج الجولة ${week} وتُخصم نقاطها من المجموع.`, `Gameweek ${week} results will be deleted and taken off the totals.`)
              : tx('يمكن حذف آخر جولة فقط، حتى تبقى الجولات مطابقة للموقع الرسمي.', 'Only the last gameweek can be deleted, so weeks stay in step with the FPL site.')}
          </p>
          {confirming ? (
            <div className="flex gap-2">
              <button onClick={() => setConfirming(false)} disabled={!!busy} className="btn-quiet">{tx('تراجع', 'Cancel')}</button>
              <button onClick={() => post({ action: 'delete', week }, 'delete')} disabled={!!busy} className="btn bg-down text-ground">{tx(`نعم، احذف الجولة ${week}`, `Yes, delete gameweek ${week}`)}</button>
            </div>
          ) : (
            <button onClick={() => setConfirming(true)} disabled={!!busy} className="btn-quiet !text-down">{tx(`حذف الجولة ${week}`, `Delete gameweek ${week}`)}</button>
          )}
        </section>
      )}
    </div>
  );
}
