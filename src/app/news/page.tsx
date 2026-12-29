'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLive } from '@/contexts/LiveContext';
import { PageTitle } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import { WEEKS, countAr, getManager, managers } from '@/utils/league';
import { KINDS, NewsData, NewsKind, PlayerNews } from '@/utils/news';
import { getSquad } from '@/utils/squads';

const KIND_KEYS = Object.keys(KINDS) as NewsKind[];
const PAGE = 10;
const TONE: Record<NewsKind, string> = { out: 'text-down', banned: 'text-down', doubt: 'text-gold', back: 'text-up', left: 'text-mute' };

/** The squad a manager will still have next week: a Free Hit squad is handed back. */
const savedPicks = (id: number): number[] => {
  const m = getManager(id)!;
  for (let week = WEEKS; week > 0; week--) {
    const squad = m.entries[week - 1]?.chip === 'Free Hit' ? null : getSquad(id, week);
    if (squad) return [...squad.starters, ...squad.bench].map((p) => p.id);
  }
  return [];
};

export default function News() {
  const { tx, language, translatePlayerName } = useLanguage();
  const { data: live, open } = useLive();
  const [news, setNews] = useState<NewsData | null>(null);
  const [failed, setFailed] = useState(false);
  const [kind, setKind] = useState<NewsKind | null>(null);
  const [shown, setShown] = useState(PAGE);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const res = await fetch('/api/news');
      if (!res.ok) throw new Error();
      setNews(await res.json());
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const name = (id: number) => translatePlayerName(getManager(id)!.player.name);
  // During a gameweek the lineups on the pitch are newer than the saved ones.
  const running = open && live?.week ? live : null;
  const squadWeek = running?.week ?? WEEKS;
  const picks = managers.map((m) => {
    const now = running?.teams.find((t) => t.id === m.player.id);
    return { id: m.player.id, ids: now && now.chip !== 'freehit' ? now.players.map((p) => p.id) : savedPicks(m.player.id) };
  });
  const ownersOf = (player: number) => picks.filter((p) => p.ids.includes(player)).map((p) => p.id);

  const ago = (at: string) => {
    const hours = Math.max(0, (Date.now() - new Date(at).getTime()) / 36e5);
    if (hours < 1) return tx('قبل أقل من ساعة', 'less than an hour ago');
    if (hours < 24) { const h = Math.floor(hours); return tx(`قبل ${countAr(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة')}`, `${h}h ago`); }
    const d = Math.floor(hours / 24);
    return tx(`قبل ${countAr(d, 'يوم', 'يومين', 'أيام', 'يوماً')}`, `${d}d ago`);
  };

  const byTime = (a: PlayerNews, b: PlayerNews) => b.at.localeCompare(a.at);
  const all = news?.players ?? [];
  const ours = all.filter((p) => ownersOf(p.id).length).sort(byTime);
  // Players who left matter only to the managers who still own them.
  const rest = all.filter((p) => p.kind !== 'left' && !ownersOf(p.id).length && (kind === null || p.kind === kind)).sort((a, b) => b.popularity - a.popularity || byTime(a, b));

  const share = () => {
    const text = [
      `📢 *${tx('أخبار حصرية', 'Exclusive news')}*${news?.week ? tx(` قبل الجولة ${news.week}`, ` before gameweek ${news.week}`) : ''}`,
      '',
      ...ours.map((p) => `${KINDS[p.kind].icon} ${p.name} (${p.club}): ${tx(...p.text)} ${ownersOf(p.id).map(name).join(tx('، ', ', '))}`),
      '',
      `${window.location.origin}/news`,
    ].join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const deadline = news?.deadline && new Date(news.deadline).toLocaleString(language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { weekday: 'long', hour: 'numeric', minute: '2-digit', hour12: true });

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{tx('أخبار حصرية', 'Exclusive news')}</PageTitle>
        <p className="text-mute mt-1">
          {news?.week && deadline
            ? tx(`من سيغيب عن الجولة ${news.week}؟ آخر موعد للتعديل: ${deadline}.`, `Who misses gameweek ${news.week}? Deadline: ${deadline}.`)
            : tx('من سيغيب، ومن عاد جاهزاً؟', 'Who is out, and who is back?')}
        </p>
      </div>

      {failed && (
        <div className="card text-center space-y-4">
          <p>{tx('موقع الفانتزي لا يرد الآن. جرّب بعد دقائق.', 'The FPL site is not answering. Try again in a few minutes.')}</p>
          <button onClick={load} className="btn-lime">{tx('حاول مرة أخرى', 'Try again')}</button>
        </div>
      )}
      {!news && !failed && <p className="card text-center text-mute" role="status">{tx('نجمع الأخبار...', 'Gathering the news...')}</p>}

      {news && (
        <>
          <section className="space-y-4">
            <div>
              <h2 className="title">{tx('يهم دوريكم', 'In your league')}</h2>
              <p className="text-sm text-mute">{tx(`لاعبون في تشكيلاتكم، حسب الجولة ${squadWeek}. انتقالات الجولة القادمة لا تظهر قبل موعدها النهائي.`, `Players in your squads as of gameweek ${squadWeek}. New transfers stay hidden until the deadline.`)}</p>
            </div>
            {ours.length ? (
              <>
                <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
                  {ours.map((p) => (
                    <article key={p.id} className="card !p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className={`text-sm font-bold ${TONE[p.kind]}`}><span aria-hidden>{KINDS[p.kind].icon}</span> {tx(...KINDS[p.kind].name)}</p>
                          <h3 className="font-display text-3xl leading-tight">{p.name} <span className="font-sans text-sm text-mute">{p.club}</span></h3>
                        </div>
                        {p.kind === 'doubt' && p.chance !== null && <span className="num text-4xl text-gold">{p.chance}%</span>}
                      </div>
                      <p>{tx(...p.text)}</p>
                      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3">
                        {ownersOf(p.id).map((id) => <span key={id} className="flex items-center gap-2 text-sm font-semibold"><PlayerAvatar player={getManager(id)!.player} size="xs" />{name(id)}</span>)}
                        <span className="text-xs text-mute ms-auto">{ago(p.at)}</span>
                      </div>
                    </article>
                  ))}
                </div>
                <button onClick={share} className="btn-lime">{tx('أرسلها للقروب', 'Send to the group')}</button>
              </>
            ) : (
              <p className="card">{tx('لا أخبار عن لاعبيكم. الكل جاهز حتى الآن.', 'No news about your players. Everyone is fit so far.')}</p>
            )}
          </section>

          {news.headlines.length > 0 && (
            <section className="card">
              <h2 className="title">{tx('من المؤتمرات الصحفية', 'From the press conferences')}</h2>
              <p className="text-sm text-mute mb-2">{tx('تغطية كلام المدربين والإصابات، في مواقعها الأصلية وباللغة الإنجليزية.', 'Coverage of what the managers said, on the original sites.')}</p>
              <ul>
                {news.headlines.map((h) => (
                  <li key={h.link} className="border-b border-line last:border-0">
                    <a href={h.link} target="_blank" rel="noopener noreferrer" className="block py-3 hover:text-lime">
                      <span dir="ltr" className="block font-semibold text-start">{h.title}</span>
                      <span className="text-sm text-mute"><bdi>{h.source}</bdi>{tx('، ', ', ')}{ago(h.at)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card">
            <h2 className="title">{tx('بقية الدوري الإنجليزي', 'The rest of the Premier League')}</h2>
            <p className="text-sm text-mute mb-3">{tx('الأكثر امتلاكاً في الفانتزي أولاً. راجعها قبل أن تشتري.', 'Most owned in FPL first. Check before you buy.')}</p>
            <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
              {[null, ...KIND_KEYS.filter((k) => k !== 'left')].map((k) => (
                <button key={k ?? 'all'} onClick={() => { setKind(k); setShown(PAGE); }} aria-pressed={kind === k} className={`btn !px-3 shrink-0 ${kind === k ? 'bg-lime text-on-lime' : 'bg-raise text-ink hover:bg-line'}`}>
                  {k ? <><span aria-hidden>{KINDS[k].icon}</span>{tx(...KINDS[k].name)}</> : tx('الكل', 'All')}
                </button>
              ))}
            </div>
            <ul>
              {rest.slice(0, shown).map((p) => (
                <li key={p.id} className="flex items-center gap-3 border-b border-line last:border-0 py-3">
                  <span className="text-2xl" role="img" aria-label={tx(...KINDS[p.kind].name)}>{KINDS[p.kind].icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold">{p.name} <span className="text-sm font-normal text-mute">{p.club}</span></span>
                    <span className="block text-sm text-mute">{tx(...p.text)}</span>
                  </span>
                  <span className="text-xs text-mute text-end shrink-0">{ago(p.at)}</span>
                </li>
              ))}
            </ul>
            {!rest.length && <p className="text-mute py-3">{tx('لا أحد في هذه القائمة الآن.', 'Nobody on this list right now.')}</p>}
            {rest.length > shown && <button onClick={() => setShown(shown + 20)} className="btn-quiet w-full mt-3">{tx('اعرض المزيد', 'Show more')}</button>}
          </section>

          <p className="text-sm text-mute">{tx('حالة اللاعبين من بيانات الفانتزي الرسمية، وتتجدد كل 10 دقائق. قد يتأخر الخبر الرسمي عن كلام المدرب.', 'Player status comes from the official FPL data, refreshed every 10 minutes. It can lag behind what the manager said.')}</p>
        </>
      )}
    </div>
  );
}
