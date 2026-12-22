'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import PlayerAvatar from '@/components/PlayerAvatar';
import fplTeams from '@/data/fplTeams.json';
import { SEASON_WEEKS, WEEKS, league, managers, managersAr, pastSeasons, weeksAr, weeksEn } from '@/utils/league';

interface Row {
  key: number;
  id: number | null;
  nameAr: string;
  name: string;
  teamName: string;
  fplId: string;
  photo: string | null;
  /** Result of checking the team number, or a hint from the league import. */
  note?: { ok: boolean; text: string };
}
type Mode = 'edit' | 'create';

const DONE = 'season-done';

let nextKey = 1;
const linked = fplTeams as Record<string, number>;

const rowsFor = (mode: Mode): Row[] =>
  managers.map(({ player: p }) => ({
    key: nextKey++,
    id: p.id,
    nameAr: p.nameAr || p.name,
    name: p.name,
    teamName: p.teamName || '',
    // Team numbers change every season, so a new one starts blank.
    fplId: mode === 'edit' && linked[p.id] ? String(linked[p.id]) : '',
    photo: null,
  }));

const blank = (): Row => ({ key: nextKey++, id: null, nameAr: '', name: '', teamName: '', fplId: '', photo: null });

/** 2026/27 -> 2027/28 */
const following = (season: string) => {
  const year = Number(season.slice(0, 4));
  return year ? `${year + 1}/${String(year + 2).slice(-2)}` : '';
};

/** Accepts a bare number or a pasted link such as .../entry/123/event/1. */
const numberIn = (text: string, kind: 'entry' | 'leagues') =>
  text.match(new RegExp(`${kind}/(\\d+)`))?.[1] ?? text.replace(/\D/g, '');

/** Square 512px JPEG, small enough for a fast site. */
const shrink = async (file: File) => {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 512, 512);
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 512, 512);
  return canvas.toDataURL('image/jpeg', 0.85);
};

const same = (a: string, b: string) => !!a && a.trim().toLowerCase() === b.trim().toLowerCase();

export default function SeasonPage() {
  const { tx } = useLanguage();
  const [local, setLocal] = useState<boolean | null>(null);
  const [mode, setMode] = useState<Mode>('edit');
  const [name, setName] = useState(league.name);
  const [season, setSeason] = useState(league.season);
  const [deadline, setDeadline] = useState(String(league.chipDeadline));
  const [leagueId, setLeagueId] = useState(league.fplLeague ? String(league.fplLeague) : '');
  const [rows, setRows] = useState<Row[]>(() => rowsFor('edit'));
  const [busy, setBusy] = useState<'league' | 'teams' | 'save' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => setLocal(['localhost', '127.0.0.1'].includes(window.location.hostname)), []);
  useEffect(() => {
    const last = sessionStorage.getItem(DONE);
    if (!last) return;
    setDone(last);
    sessionStorage.removeItem(DONE);
  }, []);
  if (local === null) return null;
  if (!local) return <p className="card text-center">{tx('هذه الصفحة تعمل على جهازك فقط.', 'This page only works on your own computer.')}</p>;

  const creating = mode === 'create';
  const canUndo = WEEKS === 0 && pastSeasons.length > 0;

  const message = (code: string) =>
    ({
      'not-found': tx('الرقم غير موجود في الموقع الرسمي لهذا الموسم.', 'That number does not exist on the FPL site this season.'),
      'too-big': tx('هذا الدوري فيه أكثر من 20 لاعباً. تأكد من الرقم.', 'That league has more than 20 managers. Check the number.'),
      offline: tx('تعذّر الوصول إلى موقع الفانتزي. حاول بعد قليل.', 'Could not reach the FPL site. Try again shortly.'),
      names: tx('كل لاعب يحتاج اسماً، ولا يتكرر الاسم.', 'Every manager needs a name, and names cannot repeat.'),
      'fpl-duplicate': tx('رقم فريق مكرر عند لاعبين.', 'Two managers share a team number.'),
      'has-results': tx('لا يمكن حذف لاعب له نتائج في هذا الموسم.', 'A manager with results this season cannot be removed.'),
      'bad-request': tx('أكمل اسم الدوري والموسم ولاعبَين على الأقل.', 'Fill in the league name, season and at least two managers.'),
      'cannot-undo': tx('لا يمكن الرجوع بعد حفظ جولات في الموسم الجديد.', 'You cannot go back once the new season has gameweeks.'),
    })[code] ?? code;

  const switchTo = (next: Mode) => {
    setMode(next);
    setSeason(next === 'create' ? following(league.season) : league.season);
    setLeagueId(next === 'edit' && league.fplLeague ? String(league.fplLeague) : '');
    setRows(rowsFor(next));
    setConfirming(false);
    setError('');
    setInfo('');
  };

  const edit = (key: number, change: Partial<Row>) => {
    setConfirming(false);
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));
  };

  const ask = async (query: string) => {
    const res = await fetch(`/api/season?${query}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  };

  const importLeague = async () => {
    setBusy('league');
    setError('');
    setInfo('');
    try {
      const data = await ask(`league=${numberIn(leagueId, 'leagues')}`);
      const official = data.rows as { fplId: number; teamName: string; manager: string }[];
      const rest = [...official];
      const updated = rows
        .filter((r) => r.nameAr || r.name || r.fplId)
        .map((r) => {
          const at = rest.findIndex((o) => String(o.fplId) === r.fplId || same(o.teamName, r.teamName) || same(o.manager, r.name) || same(o.manager, r.nameAr));
          if (at < 0) return { ...r, note: { ok: false, text: tx('لم أجده في الدوري الرسمي', 'Not found in the official league') } };
          const [o] = rest.splice(at, 1);
          return { ...r, teamName: o.teamName, fplId: String(o.fplId), note: { ok: true, text: `${tx('مربوط بـ', 'Linked to')} ${o.manager}` } };
        });
      const added = rest.map((o) => ({ ...blank(), nameAr: o.manager, name: o.manager, teamName: o.teamName, fplId: String(o.fplId), note: { ok: true, text: tx('جديد، عدّل اسمه كما تحب', 'New, rename as you like') } }));
      setRows([...updated, ...added]);
      const missing = updated.filter((r) => !r.note.ok).length;
      setInfo(
        tx(`وجدت ${official.length} في دوري «${data.name}».`, `Found ${official.length} in “${data.name}”.`) +
          (missing && added.length ? ' ' + tx('إن كان لاعب جديد في القائمة هو نفسه لاعب قديم غيّر اسم فريقه، فانقل رقمه إلى القديم واحذف المكرر.', 'If someone listed as new is an old manager with a renamed team, move the number to the old row and remove the duplicate.') : '')
      );
    } catch (e) {
      setError(message(e instanceof Error ? e.message : ''));
    } finally {
      setBusy(null);
    }
  };

  const checkTeams = async () => {
    setBusy('teams');
    setError('');
    const checked = await Promise.all(
      rows.map(async (r) => {
        if (!r.fplId) return { ...r, note: undefined };
        try {
          const t = await ask(`team=${r.fplId}`);
          return { ...r, teamName: t.teamName, note: { ok: true, text: `✓ ${t.manager}` } };
        } catch (e) {
          return { ...r, note: { ok: false, text: message(e instanceof Error ? e.message : '') } };
        }
      })
    );
    setRows(checked);
    setBusy(null);
  };

  const send = async (body: { action: Mode | 'undo'; [key: string]: unknown }) => {
    setBusy('save');
    // Set first: the dev server may refresh this page as soon as the files change.
    sessionStorage.setItem(DONE, body.action);
    setError('');
    try {
      const res = await fetch('/api/season', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      window.location.reload();
    } catch (e) {
      sessionStorage.removeItem(DONE);
      setError(message(e instanceof Error ? e.message : ''));
      setBusy(null);
      setConfirming(false);
    }
  };

  const save = () => {
    if (creating && !confirming) {
      setConfirming(true);
      return;
    }
    send({
      action: mode, name, season, chipDeadline: Number(deadline), fplLeague: Number(numberIn(leagueId, 'leagues')) || null,
      players: rows.map((r) => ({ id: r.id, name: r.name, nameAr: r.nameAr, teamName: r.teamName, fplId: Number(r.fplId) || null, photo: r.photo })),
    });
  };

  const field = (label: string, value: string, set: (v: string) => void, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-xs text-mute">
      {label}
      <input value={value} onChange={(e) => set(e.target.value)} {...extra} className="input-field mt-1 text-base" />
    </label>
  );

  const hasResults = (id: number | null) => !creating && !!managers.find((m) => m.player.id === id)?.entries.some(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="btn-quiet float-end">{tx('رجوع للجولات', 'Back to gameweeks')}</Link>
        <h1 className="title-page">{creating ? tx('موسم جديد', 'New season') : tx('إعدادات الدوري', 'League settings')}</h1>
      </div>

      {done && (
        <section role="status" className="card !border-lime">
          <h2 className="title">
            {done === 'create' ? tx(`بدأ موسم ${league.season}`, `Season ${league.season} has started`) : done === 'undo' ? tx(`رجعت إلى موسم ${league.season}`, `Back to season ${league.season}`) : tx('حُفظت التعديلات', 'Changes saved')}
          </h2>
          <p className="text-sm text-mute">{tx('ارفع المشروع إلى GitHub ليظهر التغيير لأصحابك.', 'Push the project to GitHub for your friends to see it.')}</p>
        </section>
      )}

      <div className="grid grid-cols-2 gap-2 max-w-md" role="group">
        <button onClick={() => switchTo('edit')} aria-pressed={!creating} className={creating ? 'btn-quiet' : 'btn-lime'}>{tx('الموسم الحالي', 'Current season')}</button>
        <button onClick={() => switchTo('create')} aria-pressed={creating} className={creating ? 'btn-lime' : 'btn-quiet'}>{tx('إنشاء موسم جديد', 'Create a new season')}</button>
      </div>

      {canUndo && (
        <section className="card flex flex-wrap items-center justify-between gap-3 !border-gold">
          <p className="text-sm">{tx(`لم تُحفظ أي جولة بعد. يمكنك إلغاء هذا الموسم والرجوع إلى موسم ${pastSeasons[pastSeasons.length - 1].season} كما كان.`, `No gameweeks saved yet. You can cancel this season and return to ${pastSeasons[pastSeasons.length - 1].season} exactly as it was.`)}</p>
          <button onClick={() => send({ action: 'undo' })} disabled={!!busy} className="btn-quiet">{tx('ارجع للموسم السابق', 'Return to last season')}</button>
        </section>
      )}

      <section className="card space-y-4">
        <h2 className="title">{tx('الدوري', 'League')}</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          {field(tx('اسم الدوري', 'League name'), name, setName, { maxLength: 40 })}
          {field(tx('الموسم', 'Season'), season, setSeason, { maxLength: 12, dir: 'ltr', placeholder: '2027/28' })}
          {field(tx('آخر جولة لخواص النصف الأول', 'Last gameweek for first-half chips'), deadline, setDeadline, { type: 'number', min: 1, max: 37 })}
        </div>
        <div className="rounded-lg bg-raise p-4">
          <p className="font-semibold">{tx('أسرع طريقة: رقم الدوري في الموقع الرسمي', 'Fastest way: your official league number')}</p>
          <p className="text-sm text-mute mb-3">
            {tx('افتح دوريكم في موقع الفانتزي وانسخ الرابط أو الرقم الذي بعد كلمة leagues. سيملأ أسماء الفرق وأرقامها لكل اللاعبين دفعة واحدة.', 'Open your league on the FPL site and paste its link, or the number after “leagues”. It fills in every team name and number at once.')}
          </p>
          <div className="flex flex-wrap gap-2">
            <input value={leagueId} onChange={(e) => setLeagueId(e.target.value)} dir="ltr" placeholder="fantasy.premierleague.com/leagues/1531438/standings/c" aria-label={tx('رقم الدوري الرسمي', 'Official league number')} className="input-field !w-auto flex-1 min-w-[12rem]" />
            <button onClick={importLeague} disabled={!!busy || !numberIn(leagueId, 'leagues')} className="btn-lime disabled:opacity-40">{busy === 'league' ? tx('جارٍ الجلب...', 'Fetching...') : tx('اجلب اللاعبين', 'Get managers')}</button>
          </div>
          {info && <p role="status" className="mt-3 text-sm font-semibold text-up">{info}</p>}
        </div>
      </section>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <h2 className="title">{tx('اللاعبون', 'Managers')} <span className="num text-mute">{rows.length}</span></h2>
          <button onClick={checkTeams} disabled={!!busy || !rows.some((r) => r.fplId)} className="btn-quiet disabled:opacity-40">{busy === 'teams' ? tx('جارٍ التحقق...', 'Checking...') : tx('تحقق من الأرقام', 'Check numbers')}</button>
        </div>
        <ul>
          {rows.map((r) => (
            <li key={r.key} className="py-4 border-b border-line flex gap-3 sm:gap-4">
              <label className="shrink-0 cursor-pointer text-center text-xs text-lime font-semibold focus-within:ring-2 ring-lime rounded-lg">
                {r.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.photo} alt="" className="w-14 h-14 rounded-full object-cover border-2 border-lime" />
                ) : (
                  <PlayerAvatar player={{ id: r.id ?? 0, name: r.nameAr || r.name || '؟', totalPoints: 0 }} size="md" />
                )}
                <span className="block mt-1">{tx('الصورة', 'Photo')}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      edit(r.key, { photo: await shrink(file) });
                    } catch {
                      setError(tx('لم أستطع قراءة الصورة. استخدم JPG أو PNG.', 'Could not read that photo. Use JPG or PNG.'));
                    }
                  }}
                />
              </label>
              <div className="flex-1 min-w-0">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {field(tx('الاسم بالعربي', 'Arabic name'), r.nameAr, (v) => edit(r.key, { nameAr: v }), { maxLength: 40 })}
                  {field(tx('الاسم بالإنجليزي', 'English name'), r.name, (v) => edit(r.key, { name: v }), { maxLength: 40, dir: 'auto' })}
                  {field(tx('اسم الفريق', 'Team name'), r.teamName, (v) => edit(r.key, { teamName: v }), { maxLength: 40, dir: 'auto' })}
                  {field(tx('رقم الفريق (Team ID)', 'Team ID'), r.fplId, (v) => edit(r.key, { fplId: numberIn(v, 'entry'), note: undefined }), { dir: 'ltr', inputMode: 'numeric' })}
                </div>
                <div className="flex items-center justify-between gap-2 mt-1 min-h-[2rem] text-sm">
                  <span className={r.note ? (r.note.ok ? 'text-up' : 'text-gold') : 'text-mute'}>{r.note?.text ?? (r.fplId ? '' : tx('بدون رقم: تُدخل نقاطه يدوياً', 'No number: type points by hand'))}</span>
                  {hasResults(r.id) ? null : (
                    <button onClick={() => { setConfirming(false); setRows(rows.filter((x) => x.key !== r.key)); }} className="px-3 py-2 font-semibold text-down">{tx('إزالة', 'Remove')}</button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        {rows.length < 20 && <button onClick={() => setRows([...rows, blank()])} className="btn-quiet mt-4">{tx('أضف لاعباً', 'Add a manager')}</button>}
      </section>

      {error && <p role="alert" className="rounded-lg border-2 border-down bg-panel p-3 font-semibold">{error}</p>}

      {creating && confirming && (
        <section className="card !border-gold" role="alert">
          <h2 className="title">{tx(`بدء موسم ${season} مع ${managersAr(rows.length)}؟`, `Start ${season} with ${rows.length} managers?`)}</h2>
          <p className="text-sm text-mute mt-1">
            {WEEKS > 0
              ? tx(`سيُحفظ موسم ${league.season} كاملاً في الأرشيف (${weeksAr(WEEKS)}) ويبدأ الجديد من الصفر.`, `Season ${league.season} (${weeksEn(WEEKS)}) goes to the archive in full, and the new one starts from zero.`)
              : tx('الموسم الحالي فارغ، وسيُستبدل بالجديد.', 'The current season is empty and will be replaced.')}
          </p>
          {WEEKS > 0 && WEEKS < SEASON_WEEKS && (
            <p className="text-sm font-semibold text-gold mt-2">{tx(`انتبه: موسم ${league.season} لم ينتهِ، وباقي ${weeksAr(SEASON_WEEKS - WEEKS)}.`, `Careful: ${league.season} is not finished, ${weeksEn(SEASON_WEEKS - WEEKS)} remain.`)}</p>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <button onClick={save} disabled={!!busy || rows.length < 2} className="btn-lime disabled:opacity-40">
          {busy === 'save' ? tx('جارٍ الحفظ...', 'Saving...') : !creating ? tx('احفظ التعديلات', 'Save changes') : confirming ? tx('نعم، ابدأ الموسم الجديد', 'Yes, start the new season') : tx('أنشئ الموسم', 'Create season')}
        </button>
        {confirming && <button onClick={() => setConfirming(false)} disabled={!!busy} className="btn-quiet">{tx('تراجع', 'Cancel')}</button>}
      </div>
    </div>
  );
}
