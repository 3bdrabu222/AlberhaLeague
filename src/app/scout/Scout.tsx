'use client';

import { ReactNode, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { Pitch, Shirt } from '@/components/SquadView';
import { managers, weeksAr, weeksEn } from '@/utils/league';
import { Game, Move, ScoutData, ScoutPlayer, lineup, sumXp, transfers, worthIt } from '@/utils/scout';

type Tab = 'week' | 'moves' | 'edge' | 'players' | 'fixtures';
const HORIZONS = [1, 3, 5];
const f1 = (v: number) => v.toFixed(1);
const money = (v: number) => `£${(v / 10).toFixed(1)}m`;

export default function Scout({ local }: { local: boolean }) {
  const { tx, translatePlayerName } = useLanguage();
  const [data, setData] = useState<ScoutData | null>(null);
  const [problem, setProblem] = useState('');
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>('week');
  const [horizon, setHorizon] = useState(3);
  const [freeEdit, setFreeEdit] = useState<number | null>(null);

  const load = useCallback(async (fresh = false) => {
    setLoading(true);
    setProblem('');
    try {
      const res = await fetch(`/api/scout${fresh ? '?fresh' : ''}`);
      // The pass ran out or the password changed: show the login again.
      if (res.status === 404) return window.location.reload();
      const result = await res.json();
      if (!res.ok) throw new Error();
      if (result.state === 'ready') setData(result);
      else setProblem(result.state);
    } catch {
      setProblem('offline');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setMe(Number(localStorage.getItem('scout-me')) || null);
    localStorage.setItem('scout-link', '1'); // shows the footer link on this device only
    load();
  }, [load]);

  const byId = useMemo(() => new Map((data?.players ?? []).map((p) => [p.id, p])), [data]);
  const info = me && data ? data.squads[me] : undefined;
  const squad = useMemo(() => (info?.picks ?? []).map((id) => byId.get(id)).filter((p): p is ScoutPlayer => !!p), [info, byId]);
  const free = freeEdit ?? info?.free ?? 1;
  const weeks = Math.min(horizon, data?.weeks.length ?? horizon);
  const ideas = useMemo(
    () => (data && info && squad.length === 15 ? transfers(squad, info, data.players, weeks, free) : null),
    [data, info, squad, weeks, free]
  );

  const choose = (id: number) => {
    setMe(id);
    setFreeEdit(null);
    localStorage.setItem('scout-me', String(id));
  };

  const leave = async () => {
    const res = await fetch('/api/scout/login', { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) return setProblem('offline');
    localStorage.removeItem('scout-link');
    window.location.href = '/';
  };

  const title = (
    <div>
      {local
        ? <Link href="/admin" className="btn-quiet float-end">{tx('الأدمن', 'Admin')}</Link>
        : <button onClick={leave} className="btn-quiet float-end">{tx('خروج', 'Sign out')}</button>}
      <h1 className="title-page">{tx('مستشاري', 'My scout')}</h1>
      <p className="text-mute mt-1">{tx('خاصة بك ولا يراها أصحابك.', 'Private to you.')}</p>
    </div>
  );

  if (!data) {
    const text: Record<string, string> = {
      offline: tx('تعذّر الوصول إلى موقع الفانتزي. تأكد من الإنترنت ثم أعد المحاولة.', 'Could not reach the FPL site. Check your connection and try again.'),
      'season-over': tx('انتهى الموسم. ترجع الصفحة للعمل مع بداية الموسم القادم.', 'The season is over. This page returns with the next one.'),
      'too-early': tx('تحتاج التوقعات إلى 3 جولات منتهية على الأقل.', 'Forecasts need at least 3 finished gameweeks.'),
    };
    return (
      <div className="space-y-6">
        {title}
        <div className="card text-center py-12" role="status">
          <p className="font-semibold">{loading ? tx('أجمع أرقام اللاعبين والمباريات...', 'Collecting player and fixture numbers...') : text[problem] ?? text.offline}</p>
          {!loading && problem === 'offline' && <button onClick={() => load()} className="btn-lime mt-4">{tx('أعد المحاولة', 'Try again')}</button>}
        </div>
      </div>
    );
  }

  const linked = managers.filter((m) => data.squads[m.player.id]);
  if (!me || !info || squad.length !== 15) {
    return (
      <div className="space-y-6">
        {title}
        <section className="card">
          <h2 className="title mb-3">{tx('أي فريق فريقك؟', 'Which team is yours?')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {linked.map((m) => <button key={m.player.id} onClick={() => choose(m.player.id)} className="btn-quiet">{translatePlayerName(m.player.name)}</button>)}
          </div>
          {!linked.length && <p className="text-mute">{tx('لا توجد فرق مربوطة. أضف أرقام الفرق من إعدادات الدوري في الأدمن.', 'No linked teams. Add team numbers in the admin league settings.')}</p>}
        </section>
      </div>
    );
  }

  const next = data.weeks[0];
  const team = (p: ScoutPlayer) => data.teams[p.team];
  const best = lineup(squad);
  const nameOf = (id: number) => translatePlayerName(managers.find((m) => m.player.id === id)?.player.name ?? '');
  const place = (pos: number) => ['', tx('حارس', 'GKP'), tx('دفاع', 'DEF'), tx('وسط', 'MID'), tx('هجوم', 'FWD')][pos];
  const span = tx(weeks === 1 ? 'الجولة القادمة' : `${weeksAr(weeks)} قادمة`, weeks === 1 ? 'next gameweek' : `next ${weeksEn(weeks)}`);

  const opponents = (games: Game[]) =>
    games.length ? games.map((g) => `${g.opp} ${g.home ? tx('(أرضه)', '(H)') : tx('(خارج)', '(A)')}`).join(tx(' و', ' + ')) : tx('لا يلعب', 'No match');

  /** The strongest arguments for a player in the next gameweek. */
  const reasons = (p: ScoutPlayer) => {
    const games = team(p).games[0];
    const list: string[] = [];
    if (games.length > 1) list.push(tx('يلعب مباراتين', 'Plays twice'));
    if (games.some((g) => g.attack >= 1.12) && p.pos > 2) list.push(tx('دفاع الخصم ضعيف', 'Weak opposing defence'));
    if (p.pos <= 2 && p.cleanChance >= 0.33) list.push(tx(`فرصة شباك نظيفة ${Math.round(p.cleanChance * 100)}%`, `${Math.round(p.cleanChance * 100)}% clean sheet chance`));
    if (p.pens) list.push(tx('منفذ الجزاء', 'Takes penalties'));
    if (p.xg + p.xa >= 0.5) list.push(tx(`${(p.xg + p.xa).toFixed(2)} هدف وصناعة متوقعة كل 90 دقيقة`, `${(p.xg + p.xa).toFixed(2)} expected goals + assists per 90`));
    if (p.form >= 6) list.push(tx(`مستواه الأخير ${f1(p.form)}`, `Form ${f1(p.form)}`));
    if (p.parts.defcon >= 0.8) list.push(tx('يكسب نقاط الدفاع كثيراً', 'Often earns defensive points'));
    return list.slice(0, 3);
  };

  // --- Alerts about my own squad
  const alerts: { p: ScoutPlayer; text: string; bad: boolean }[] = squad.flatMap((p) => {
    const list: { p: ScoutPlayer; text: string; bad: boolean }[] = [];
    if (p.status !== 'a') list.push({ p, text: `${tx('مشاركته', 'Chance of playing')} ${p.chance}%: ${p.news}`, bad: p.chance < 75 });
    else if (!team(p).games[0].length) list.push({ p, text: tx('فريقه لا يلعب هذه الجولة', 'His team has no match'), bad: true });
    else if (p.starts < 0.5) list.push({ p, text: tx('لا يلعب أساسياً غالباً في الجولات الأخيرة', 'Has not been starting regularly'), bad: false });
    if (p.move <= -90) list.push({ p, text: tx('سعره قريب من النزول', 'Price close to dropping'), bad: false });
    return list;
  });

  // --- Chips still available
  const chipNames: Record<string, string> = { '3xc': tx('تريبل كابتن', 'Triple Captain'), bboost: tx('بنش بوست', 'Bench Boost') };
  const chipIdeas = Object.keys(chipNames).flatMap((name) => {
    const options = data.weeks.map((week, i) => {
      const half = week <= data.chipDeadline ? 1 : 2;
      const eleven = lineup(squad, i);
      const worth = name === '3xc' ? eleven.captain.xp[i] : eleven.bench.reduce((s, p) => s + p.xp[i], 0);
      return { week, half, worth, who: eleven.captain.name };
    }).filter((o) => !info.chips.some((c) => c.name === name && c.half === o.half));
    if (!options.length) return [];
    return [{ name, ...options.reduce((a, b) => (b.worth > a.worth ? b : a)) }];
  });

  const topMove = ideas && [...ideas.singles, ...ideas.doubles].sort((a, b) => b.net - a.net)[0];
  const single = ideas?.singles[0];
  const suggested = topMove && topMove.net >= worthIt(weeks) * topMove.in.length ? topMove : single && single.net >= worthIt(weeks) ? single : null;

  // --- Compared with friends
  const rivals = linked.length - 1;
  const others = (p: ScoutPlayer) => p.owners.filter((id) => id !== me);
  const secret = data.players.filter((p) => !p.owners.length && p.starts >= 0.5).sort((a, b) => sumXp(b, weeks) - sumXp(a, weeks)).slice(0, 8);
  const danger = data.players.filter((p) => !p.owners.includes(me) && others(p).length >= 2)
    .sort((a, b) => sumXp(b, weeks) * others(b).length - sumXp(a, weeks) * others(a).length).slice(0, 8);
  const strengths = linked.map((m) => {
    const theirs = data.squads[m.player.id].picks.map((id) => byId.get(id)).filter((p): p is ScoutPlayer => !!p);
    return { id: m.player.id, xp: lineup(theirs).total, captain: lineup(theirs).captain?.name };
  }).sort((a, b) => b.xp - a.xp);

  // Each name is isolated so Latin names keep their order inside Arabic text.
  const names = (list: ScoutPlayer[]) => list.map((p, i) => <span key={p.id}>{i > 0 && tx(' و', ' and ')}<bdi className="font-bold">{p.name}</bdi></span>);
  const sentence = (m: Move) => <>{tx('بِع', 'sell')} {names(m.out)} {tx('واشترِ', 'and buy')} {names(m.in)}</>;

  const Card = ({ p, mark }: { p: ScoutPlayer; mark?: string }) => (
    <div className="relative w-full rounded-md overflow-hidden border border-white/40 bg-white/15 shadow-lg">
      <div className="h-10 sm:h-16 px-[8%] pt-1 overflow-hidden flex justify-center">
        <div className="w-full max-w-[3rem] sm:max-w-[4.5rem]"><Shirt club={team(p).short} keeper={p.pos === 1} /></div>
      </div>
      {mark && <span className={`absolute top-1 left-1 w-4 h-4 sm:w-6 sm:h-6 rounded-full flex items-center justify-center font-score font-bold text-xs sm:text-base ${mark === 'C' ? 'bg-[#C8FF3D] text-[#0A1C0C]' : 'bg-[#0A1C12] text-white'}`}>{mark}</span>}
      {p.status !== 'a' && <span className="absolute top-1 right-1 w-4 h-4 sm:w-6 sm:h-6 rounded-full flex items-center justify-center bg-[#FFC83D] text-[#0A1C0C] font-bold text-xs sm:text-base" title={p.news}>!</span>}
      <div className="bg-white text-[#0A2015] text-center text-[10px] sm:text-sm font-semibold leading-4 sm:leading-6 px-0.5 truncate">{p.name}</div>
      <div className="bg-[#0A2015] text-center font-score font-bold text-sm sm:text-lg leading-5 sm:leading-6 text-[#C8FF3D]">{f1(p.xp[0])}</div>
    </div>
  );

  const Person = ({ p, children }: { p: ScoutPlayer; children?: ReactNode }) => (
    <div className="flex items-center gap-3 min-w-0">
      <span className="w-9 shrink-0"><Shirt club={team(p).short} keeper={p.pos === 1} /></span>
      <span className="min-w-0">
        <span className="block font-bold truncate" dir="auto">{p.name}</span>
        <span className="block text-sm text-mute">{children ?? <>{place(p.pos)} <span className="num">{money(p.price)}</span></>}</span>
      </span>
    </div>
  );

  const MoveCard = ({ m }: { m: Move }) => (
    <li className="rounded-lg bg-raise p-4 flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="flex-1 min-w-[15rem] space-y-3">
        {m.out.map((o, i) => (
          <div key={o.id} className="grid grid-cols-2 gap-3">
            <div><span className="text-xs font-semibold text-down">{tx('بِع', 'Sell')}</span><Person p={o}><span className="num">{money(info.sell[o.id] ?? o.price)}</span></Person></div>
            <div><span className="text-xs font-semibold text-up">{tx('اشترِ', 'Buy')}</span><Person p={m.in[i]}><span className="num">{money(m.in[i].price)}</span></Person></div>
          </div>
        ))}
      </div>
      <div className="text-center">
        <div className={`num text-3xl ${m.net >= worthIt(weeks) * m.in.length ? 'text-up' : m.net <= 0 ? 'text-down' : 'text-ink'}`}>{m.net > 0 ? '+' : ''}{f1(m.net)}</div>
        <div className="text-xs text-mute">{m.hit ? tx(`بعد خصم ${m.hit}`, `after a ${m.hit}-point hit`) : tx('نقاط إضافية', 'extra points')}</div>
        <div className="text-xs text-mute mt-1">{tx('يبقى معك', 'Left over')} <span className="num">{money(m.left)}</span></div>
      </div>
    </li>
  );

  const List = ({ list, note }: { list: ScoutPlayer[]; note: (p: ScoutPlayer) => ReactNode }) => (
    <ul>
      {list.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-3 py-3 border-b border-line last:border-0">
          <Person p={p}>{note(p)}</Person>
          <span className="num text-2xl">{f1(sumXp(p, weeks))}</span>
        </li>
      ))}
    </ul>
  );

  const toggle = (options: number[], value: number, set: (v: number) => void, label: (v: number) => string, name: string) => (
    <div role="group" aria-label={name} className="inline-flex rounded-lg bg-raise p-1">
      {options.map((o) => (
        <button key={o} onClick={() => set(o)} aria-pressed={value === o} className={`min-h-[40px] px-4 rounded-md text-sm font-semibold ${value === o ? 'bg-lime text-on-lime' : ''}`}>{label(o)}</button>
      ))}
    </div>
  );
  const horizonPicker = toggle(HORIZONS, horizon, setHorizon, (h) => tx(h === 1 ? 'جولة' : weeksAr(h), h === 1 ? '1 week' : `${h} weeks`), tx('مدى التوقع', 'Forecast length'));

  const tabs: [Tab, string][] = [
    ['week', tx('جولتي', 'My gameweek')],
    ['moves', tx('الانتقالات', 'Transfers')],
    ['edge', tx('ضد أصحابي', 'Versus friends')],
    ['players', tx('كل اللاعبين', 'All players')],
    ['fixtures', tx('المباريات', 'Fixtures')],
  ];
  const deadline = new Date(data.deadline).toLocaleString(tx('ar-u-nu-latn', 'en-GB'), { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

  return (
    <div className="space-y-6">
      {title}

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-mute">
          {tx('فريقي', 'My team')}
          <select value={me} onChange={(e) => choose(Number(e.target.value))} className="select mt-1 text-base">
            {linked.map((m) => <option key={m.player.id} value={m.player.id}>{translatePlayerName(m.player.name)}</option>)}
          </select>
        </label>
        <button onClick={() => load(true)} disabled={loading} className="btn-quiet min-h-[48px]">{loading ? tx('جارٍ التحديث...', 'Updating...') : tx('حدّث الأرقام', 'Refresh numbers')}</button>
        <p className="text-sm text-mute py-3">{tx(`آخر موعد للجولة ${next}:`, `Gameweek ${next} deadline:`)} <strong className="text-ink">{deadline}</strong></p>
      </div>
      {problem && <p role="alert" className="rounded-lg border-2 border-down bg-panel p-3 font-semibold">{tx('تعذّر التحديث. الأرقام المعروضة من آخر تحديث ناجح.', 'Update failed. Showing the last successful numbers.')}</p>}

      <nav className="flex gap-1 overflow-x-auto border-b border-line" aria-label={tx('أقسام المستشار', 'Scout sections')}>
        {tabs.map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} aria-current={tab === key ? 'page' : undefined} className={`shrink-0 min-h-[44px] px-3 sm:px-4 font-semibold border-b-2 ${tab === key ? 'border-lime text-lime' : 'border-transparent text-mute hover:text-ink'}`}>{label}</button>
        ))}
      </nav>

      {tab === 'week' && (
        <>
          <section className="grid md:grid-cols-2 gap-4">
            <div className="card">
              <h2 className="title">{tx('الكابتن', 'Captain')}</h2>
              <ol className="mt-2">
                {[...best.xi].sort((a, b) => b.xp[0] - a.xp[0]).slice(0, 3).map((p, i) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 py-3 border-b border-line last:border-0">
                    <div className="min-w-0">
                      <Person p={p}>{opponents(team(p).games[0])}</Person>
                      <p className="text-sm text-mute mt-1">{reasons(p).join(tx('، ', ', '))}</p>
                    </div>
                    <span className={`num ${i === 0 ? 'text-4xl text-lime' : 'text-2xl'}`}>{f1(p.xp[0] * 2)}</span>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-mute mt-2">{tx('الرقم هو نقاطه المتوقعة مضاعفة.', 'Expected points, doubled.')}</p>
            </div>
            <div className="space-y-4">
              <div className="card">
                <h2 className="title">{tx('انتبه', 'Watch out')}</h2>
                {alerts.length ? (
                  <ul className="mt-2 space-y-2">
                    {alerts.map((a, i) => <li key={i} className="text-sm"><strong className={a.bad ? 'text-down' : 'text-gold'}>{a.p.name}</strong> <span dir="auto">{a.text}</span></li>)}
                  </ul>
                ) : <p className="text-mute mt-1">{tx('لا إصابات ولا إيقافات في فريقك.', 'No injuries or suspensions in your team.')}</p>}
              </div>
              <div className="card">
                <h2 className="title">{tx('الانتقال', 'Transfer')}</h2>
                <p className="mt-1">
                  {suggested
                    ? <>{sentence(suggested)} <span className="num text-xl text-up">+{f1(suggested.net)}</span></>
                    : tx('لا يوجد انتقال يستحق. احتفظ به للجولة التالية.', 'Nothing is worth it. Save the transfer.')}
                </p>
                <button onClick={() => setTab('moves')} className="mt-2 min-h-[44px] font-semibold text-lime">{tx('كل الاقتراحات', 'All suggestions')}</button>
              </div>
              {chipIdeas.length > 0 && (
                <div className="card">
                  <h2 className="title">{tx('الخواص', 'Chips')}</h2>
                  <ul className="mt-2 space-y-1 text-sm">
                    {chipIdeas.map((c) => (
                      <li key={c.name}><strong>{chipNames[c.name]}</strong>: {tx(`أفضلها الجولة ${c.week}`, `best in gameweek ${c.week}`)}{c.name === '3xc' && ` (${c.who})`} <span className="num text-up">+{f1(c.worth)}</span></li>
                    ))}
                  </ul>
                  <p className="text-xs text-mute mt-2">{tx(`من الجولات ${data.weeks[0]} إلى ${data.weeks[data.weeks.length - 1]} فقط. الجولات المزدوجة لاحقاً قد تكون أفضل.`, `Only looks at gameweeks ${data.weeks[0]} to ${data.weeks[data.weeks.length - 1]}. Later double gameweeks may be better.`)}</p>
                </div>
              )}
            </div>
          </section>

          <section className="card">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h2 className="title">{tx(`أفضل تشكيلة للجولة ${next}`, `Best eleven for gameweek ${next}`)}</h2>
              <p className="text-mute">{tx('المتوقع', 'Expected')} <span className="num text-3xl text-lime">{Math.round(best.total)}</span></p>
            </div>
            <div dir="ltr" className="relative isolate rounded-xl overflow-hidden bg-[#0A2015]">
              <Pitch />
              <div className="relative pt-9 sm:pt-7 space-y-3 sm:space-y-4">
                {[1, 2, 3, 4].map((pos, i) => (
                  <div key={pos} className={`flex justify-evenly ${i === 0 ? '' : i === 1 ? 'px-[5%]' : 'px-[1%]'}`}>
                    {best.xi.filter((p) => p.pos === pos).map((p) => (
                      <div key={p.id} className="w-[18.5%] max-w-[7rem]"><Card p={p} mark={p === best.captain ? 'C' : p === best.vice ? 'V' : undefined} /></div>
                    ))}
                  </div>
                ))}
                <div className="mx-auto w-[96%] sm:w-[86%] rounded-t-xl bg-[#DDF3E2]/25 border border-b-0 border-white/30 px-2 pt-2 pb-3">
                  <div className="flex justify-evenly">
                    {best.bench.map((p, i) => (
                      <div key={p.id} className="w-[21%] max-w-[7rem]">
                        <div dir="auto" className="text-center text-xs sm:text-sm font-semibold text-white mb-1">{i > 0 && `${i}. `}{place(p.pos)}</div>
                        <Card p={p} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {tab === 'moves' && ideas && (
        <section className="card space-y-5">
          <div className="flex flex-wrap items-center gap-4">
            {horizonPicker}
            <div className="flex items-center gap-2 text-sm">
              {tx('انتقالاتك المجانية', 'Free transfers')}
              <button onClick={() => setFreeEdit(Math.max(0, free - 1))} aria-label={tx('أقل', 'Fewer')} className="btn-quiet !px-0 w-11">−</button>
              <span className="num text-2xl w-6 text-center">{free}</span>
              <button onClick={() => setFreeEdit(Math.min(5, free + 1))} aria-label={tx('أكثر', 'More')} className="btn-quiet !px-0 w-11">+</button>
            </div>
            <span className="text-sm text-mute">{tx('في البنك', 'In the bank')} <span className="num text-lg text-ink">{money(info.bank)}</span></span>
          </div>
          <p className={`rounded-lg border-2 p-3 font-semibold ${suggested ? 'border-lime' : 'border-gold'}`}>
            {suggested
              ? <>{tx(`أفضل خطوة خلال ${span}:`, `Best move over the ${span}:`)} {sentence(suggested)}</>
              : free >= 5
                ? tx('الفروق صغيرة، لكن رصيدك ممتلئ، فاستخدم انتقالاً حتى لا يضيع.', 'Gains are small, but you are at the maximum, so use one rather than lose it.')
                : tx('الفروق صغيرة. الأفضل أن تحتفظ بالانتقال.', 'Gains are small. Better to save the transfer.')}
          </p>
          <div>
            <h2 className="title mb-3">{tx('انتقال واحد', 'One transfer')}</h2>
            {ideas.singles.length ? <ul className="grid lg:grid-cols-2 gap-3">{ideas.singles.map((m) => <MoveCard key={`${m.out[0].id}-${m.in[0].id}`} m={m} />)}</ul> : <p className="text-mute">{tx('لا يوجد لاعب متاح يحسّن تشكيلتك.', 'No available player improves your team.')}</p>}
          </div>
          {ideas.doubles.length > 0 && (
            <div>
              <h2 className="title mb-3">{tx('انتقالان معاً', 'Two together')}</h2>
              <ul className="grid lg:grid-cols-2 gap-3">{ideas.doubles.map((m) => <MoveCard key={[...m.out, ...m.in].map((p) => p.id).join('-')} m={m} />)}</ul>
            </div>
          )}
          <p className="text-xs text-mute">{tx('الزيادة محسوبة على أفضل تشكيلة لك مع الكابتن. الموقع الرسمي لا يُظهر الانتقالات التي أجريتها لهذه الجولة قبل موعدها، فالحساب على تشكيلتك في الجولة الماضية.', 'Gains use your best eleven with captain. FPL hides transfers you already made for this gameweek until the deadline, so this uses your last squad.')}</p>
        </section>
      )}

      {tab === 'edge' && (
        <>
          {horizonPicker}
          <div className="grid md:grid-cols-2 gap-4">
            <section className="card">
              <h2 className="title">{tx('أسرار لا يملكها أحد', 'Nobody owns them')}</h2>
              <p className="text-sm text-mute">{tx('أقوى لاعبين خارج فرق دوريكم كلها. نقاطهم لك وحدك.', 'The best players outside every team in your league.')}</p>
              <List list={secret} note={(p) => <>{place(p.pos)} <span className="num">{money(p.price)}</span></>} />
            </section>
            <section className="card">
              <h2 className="title">{tx('خطر عليك', 'A threat to you')}</h2>
              <p className="text-sm text-mute">{tx('عند أصحابك وليسوا عندك. إذا سجلوا خسرت الفارق.', 'Your friends have them and you do not.')}</p>
              <List list={danger} note={(p) => tx(`عند ${others(p).length} من ${rivals}: ${others(p).map(nameOf).join('، ')}`, `${others(p).length} of ${rivals}: ${others(p).map(nameOf).join(', ')}`)} />
            </section>
          </div>
          <section className="card">
            <h2 className="title">{tx(`المتوقع لكل فريق في الجولة ${next}`, `Expected in gameweek ${next}`)}</h2>
            <p className="text-sm text-mute mb-2">{tx('بأفضل تشكيلة ممكنة من لاعبيهم الحاليين، قبل أي انتقالات.', 'With the best eleven from their current players, before transfers.')}</p>
            <ol>
              {strengths.map((s, i) => (
                <li key={s.id} className={`flex items-center gap-3 py-3 border-b border-line last:border-0 ${s.id === me ? 'text-lime font-bold' : ''}`}>
                  <span className="num w-6 text-mute">{i + 1}</span>
                  <span className="flex-1">{nameOf(s.id)} <span className="text-sm text-mute font-normal">{tx('الكابتن الأنسب', 'Best captain')} {s.captain}</span></span>
                  <span className="num text-2xl">{f1(s.xp)}</span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}

      {tab === 'players' && <Explorer data={data} me={me} weeks={weeks} picker={horizonPicker} place={place} span={span} opponents={opponents} />}
      {tab === 'fixtures' && <Fixtures data={data} mine={squad} />}

      <footer className="text-sm text-mute space-y-1">
        {data.test && (
          <p>
            {tx(
              `اختبار الدقة على آخر ${weeksAr(data.test.weeks)}: أفضل 10 ترشيحات جلبت ${f1(data.test.summary.model.top10)} نقطة للاعب، مقابل ${f1(data.test.summary.average.top10)} لمن يختار بمتوسط النقاط و${f1(data.test.summary.form.top10)} لمن يختار بالمستوى الأخير.`,
              `Accuracy over the last ${data.test.weeks} gameweeks: the top 10 picks averaged ${f1(data.test.summary.model.top10)} points each, against ${f1(data.test.summary.average.top10)} when picking by season average and ${f1(data.test.summary.form.top10)} by recent form.`
            )}
          </p>
        )}
        <p>{tx('التوقعات متوسطات وليست ضماناً، وقد يفاجئك لاعب في أي جولة.', 'Forecasts are averages, not guarantees.')}</p>
      </footer>
    </div>
  );
}

type SortKey = 'xp' | 'next' | 'value' | 'form' | 'xg' | 'xa' | 'starts' | 'owned' | 'price' | 'total';

function Explorer({ data, me, weeks, picker, place, span, opponents }: { data: ScoutData; me: number; weeks: number; picker: ReactNode; place: (pos: number) => string; span: string; opponents: (g: Game[]) => string }) {
  const { tx } = useLanguage();
  const [pos, setPos] = useState(0);
  const [max, setMax] = useState(0);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('xp');
  const [show, setShow] = useState(20);
  const search = useDeferredValue(query.trim().toLowerCase());

  const columns: [SortKey, string, (p: ScoutPlayer) => number, (v: number) => string][] = [
    ['xp', tx(`متوقع ${span}`, `xP ${span}`), (p) => sumXp(p, weeks), f1],
    ['next', tx('الجولة القادمة', 'Next'), (p) => p.xp[0], f1],
    ['price', tx('السعر', 'Price'), (p) => p.price, money],
    ['value', tx('لكل مليون', 'Per £m'), (p) => sumXp(p, weeks) / (p.price / 10), (v) => v.toFixed(2)],
    ['form', tx('المستوى', 'Form'), (p) => p.form, f1],
    ['total', tx('نقاط الموسم', 'Total'), (p) => p.total, String],
    ['xg', tx('أهداف متوقعة/90', 'xG/90'), (p) => p.xg, (v) => v.toFixed(2)],
    ['xa', tx('صناعة متوقعة/90', 'xA/90'), (p) => p.xa, (v) => v.toFixed(2)],
    ['starts', tx('يلعب 60 دقيقة', 'Plays 60+'), (p) => p.starts, (v) => `${Math.round(v * 100)}%`],
    ['owned', tx('امتلاك عالمي', 'Owned'), (p) => p.owned, (v) => `${f1(v)}%`],
  ];
  const by = columns.find((c) => c[0] === sort)![2];
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const list = data.players
    .filter((p) => (!pos || p.pos === pos) && (!max || p.price <= max) && (!search || plain(p.name).includes(plain(search)) || plain(data.teams[p.team].name).includes(plain(search))))
    .filter((p) => search || p.minutes >= 180)
    .sort((a, b) => by(b) - by(a));

  return (
    <section className="card">
      <div className="flex flex-wrap items-end gap-3 mb-4">
        {picker}
        <select aria-label={tx('المركز', 'Position')} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="select !w-auto">
          <option value={0}>{tx('كل المراكز', 'All positions')}</option>
          {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{place(n)}</option>)}
        </select>
        <select aria-label={tx('أعلى سعر', 'Maximum price')} value={max} onChange={(e) => setMax(Number(e.target.value))} className="select !w-auto">
          <option value={0}>{tx('أي سعر', 'Any price')}</option>
          {[45, 50, 55, 60, 70, 80, 100].map((n) => <option key={n} value={n}>{tx('حتى', 'Up to')} {money(n)}</option>)}
        </select>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx('ابحث باسم اللاعب أو النادي', 'Search player or club')} aria-label={tx('بحث', 'Search')} className="input-field !w-auto flex-1 min-w-[12rem] min-h-[48px]" />
      </div>
      <div className="overflow-x-auto -mx-4 sm:-mx-6 px-4 sm:px-6">
        <table className="w-full text-sm whitespace-nowrap">
          <thead>
            <tr className="border-b border-line text-mute">
              <th scope="col" className="text-start font-semibold py-2 pe-4">{tx('اللاعب', 'Player')}</th>
              {columns.map(([key, label]) => (
                <th key={key} scope="col" aria-sort={sort === key ? 'descending' : undefined} className="px-2">
                  <button onClick={() => setSort(key)} className={`min-h-[44px] font-semibold ${sort === key ? 'text-lime' : 'hover:text-ink'}`}>{label}{sort === key && ' ↓'}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(0, show).map((p) => (
              <tr key={p.id} className="border-b border-line">
                <th scope="row" className="text-start font-normal py-2 pe-4">
                  <span className="flex items-center gap-2">
                    <span className="w-8 shrink-0"><Shirt club={data.teams[p.team].short} keeper={p.pos === 1} /></span>
                    <span>
                      <span className="font-bold">{p.name}</span>
                      {p.owners.includes(me) && <span className="ms-2 text-xs font-semibold text-lime">{tx('عندك', 'Yours')}</span>}
                      {p.status !== 'a' && <span className="ms-2 text-xs font-semibold text-gold" title={p.news}>{p.chance}%</span>}
                      {p.move >= 90 && <span className="ms-2 text-xs font-semibold text-up">{tx('سعره قريب من الارتفاع', 'Price close to rising')}</span>}
                      {p.move <= -90 && <span className="ms-2 text-xs font-semibold text-down">{tx('سعره قريب من النزول', 'Price close to dropping')}</span>}
                      <span className="block text-xs text-mute">{place(p.pos)}{tx('، ', ', ')}{opponents(data.teams[p.team].games[0])}</span>
                    </span>
                  </span>
                </th>
                {columns.map(([key, , value, format]) => <td key={key} className="px-2 text-center"><span className={`num text-lg ${sort === key ? 'text-lime' : ''}`}>{format(value(p))}</span></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <p className="py-6 text-center text-mute">{tx('لا يوجد لاعب بهذه الشروط.', 'No players match.')}</p>}
      {list.length > show && <button onClick={() => setShow(show + 20)} className="btn-quiet mt-4">{tx('اعرض المزيد', 'Show more')}</button>}
    </section>
  );
}

function Fixtures({ data, mine }: { data: ScoutData; mine: ScoutPlayer[] }) {
  const { tx } = useLanguage();
  const [side, setSide] = useState<'attack' | 'defence'>('attack');
  const ease = (id: string) => data.teams[id].games.slice(0, 5).reduce((s, g) => s + g.reduce((a, x) => a + x[side], 0), 0);
  const rows = Object.keys(data.teams).sort((a, b) => ease(b) - ease(a));
  const shade = (v: number) =>
    v >= 1.2 ? 'bg-[#1E8E4E] text-white' : v >= 1.05 ? 'bg-[#A9DDB8] text-[#0A2015]' : v >= 0.93 ? 'bg-raise text-ink' : v >= 0.82 ? 'bg-[#F2B8A8] text-[#3A0F08]' : 'bg-[#B23A2C] text-white';
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h2 className="title">{tx('أسهل المباريات القادمة', 'Easiest fixtures ahead')}</h2>
        <div role="group" className="inline-flex rounded-lg bg-raise p-1">
          {(['attack', 'defence'] as const).map((s) => <button key={s} onClick={() => setSide(s)} aria-pressed={side === s} className={`min-h-[40px] px-4 rounded-md text-sm font-semibold ${side === s ? 'bg-lime text-on-lime' : ''}`}>{s === 'attack' ? tx('للهجوم', 'For attackers') : tx('للدفاع', 'For defenders')}</button>)}
        </div>
      </div>
      <p className="text-sm text-mute mb-4">{tx('الأخضر أسهل والأحمر أصعب. الأسهل خلال 5 جولات في الأعلى، والرقم بجانب النادي عدد لاعبيك منه.', 'Green is easier, red is harder. Easiest over 5 gameweeks first; the number by a club is how many of its players you own.')}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-center border-separate border-spacing-1">
          <thead><tr className="text-mute"><th scope="col" className="text-start">{tx('النادي', 'Club')}</th>{data.weeks.map((w) => <th key={w} scope="col" className="num !table-cell">{w}</th>)}</tr></thead>
          <tbody>
            {rows.map((id) => {
              const own = mine.filter((p) => String(p.team) === id).length;
              return (
                <tr key={id}>
                  <th scope="row" className="text-start whitespace-nowrap pe-2"><span className="flex gap-2">{data.teams[id].short}{own > 0 && <span className="num text-lime">{own}</span>}</span></th>
                  {data.teams[id].games.map((games, i) => (
                    <td key={i} className="p-0">
                      {games.length ? games.map((g, k) => <span key={k} dir="ltr" className={`block rounded px-1 py-2 font-semibold whitespace-nowrap ${shade(g[side])}`}>{g.opp} {g.home ? '(H)' : '(A)'}</span>) : <span className="block py-2 text-mute">{tx('لا يلعب', 'Blank')}</span>}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
