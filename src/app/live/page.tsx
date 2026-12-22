'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { ChipTag, Move } from '@/components/Bits';
import PlayerAvatar from '@/components/PlayerAvatar';
import { PitchView } from '@/components/SquadView';
import { Chip, managers } from '@/utils/league';

type Phase = 'done' | 'playing' | 'waiting';
interface LivePlayer {
  id: number; name: string; club: string; pos: number; mult: number; role: 'C' | 'V' | null; cameOn: boolean; benched: boolean;
  points: number; minutes: number; phase: Phase; goals: number; assists: number;
}
interface LiveTeam { id: number; before: number; cost: number; chip: string | null; points: number; total: number; players: LivePlayer[] }
interface Live {
  week: number | null; settled: boolean; updated: string;
  upcoming: { week: number; deadline: string } | null;
  fixtures: { id: number; home: string; away: string; homeGoals: number | null; awayGoals: number | null; kickoff: string | null; minutes: number; phase: Phase }[];
  teams: LiveTeam[];
}

const CHIP: Record<string, Chip> = { wildcard: 'Wildcard', bboost: 'Bench Boost', freehit: 'Free Hit', '3xc': 'Triple Captain' };

/** Position in a list by a score; equal scores share a place. */
const placeBy = (teams: LiveTeam[], score: (t: LiveTeam) => number, t: LiveTeam) => 1 + teams.filter((o) => score(o) > score(t)).length;

export default function LivePage() {
  const { tx, translatePlayerName } = useLanguage();
  const [data, setData] = useState<Live | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [by, setBy] = useState<'total' | 'points'>('total');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/live', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      setData(await res.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  const playing = data?.fixtures?.some((f) => f.phase === 'playing') ?? false;
  useEffect(() => {
    load();
    const refresh = () => document.visibilityState === 'visible' && load();
    // Every minute during matches, every five otherwise, and at once when the phone is unlocked.
    const timer = setInterval(refresh, playing ? 60_000 : 300_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load, playing]);

  const locale = tx('ar-u-nu-latn', 'en-GB');
  const day = (iso: string) => new Date(iso).toLocaleString(locale, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  const time = (iso: string) => new Date(iso).toLocaleString(locale, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const deadline = data?.upcoming && <p className="text-mute">{tx(`آخر موعد للجولة ${data.upcoming.week}:`, `Gameweek ${data.upcoming.week} deadline:`)} <strong className="text-ink">{day(data.upcoming.deadline)}</strong></p>;

  if (!data?.week) {
    return (
      <div className="space-y-6">
        <h1 className="title-page">{tx('مباشر', 'Live')}</h1>
        <div className="card text-center py-12" role="status">
          {data ? deadline ?? <p>{tx('لا توجد جولة حالياً.', 'No gameweek right now.')}</p> : failed ? (
            <>
              <p className="font-semibold">{tx('موقع الفانتزي لا يستجيب الآن. يحدث هذا عادة وقت تحديثه قبل بداية الجولة.', 'The FPL site is not answering. This usually happens while it updates before a gameweek.')}</p>
              <button onClick={load} className="btn-lime mt-4">{tx('أعد المحاولة', 'Try again')}</button>
            </>
          ) : <p className="font-semibold">{tx('أجلب النقاط...', 'Getting the points...')}</p>}
        </div>
      </div>
    );
  }

  const teams = [...data.teams].sort((a, b) => b[by] - a[by] || b.total - a.total);
  const over = data.fixtures.every((f) => f.phase === 'done');
  const status = playing ? tx('مباشر الآن', 'Live now') : data.settled ? tx('نتيجة نهائية', 'Final') : over ? tx('انتهت المباريات، والنقاط قيد المراجعة', 'Matches over, points under review') : tx('بين المباريات', 'Between matches');
  const nameOf = (id: number) => translatePlayerName(managers.find((m) => m.player.id === id)?.player.name ?? '');

  // Players who moved the league most: points times how many times they count.
  const impact = Object.values(
    data.teams.reduce<Record<number, { p: LivePlayer; owners: { id: number; mult: number }[] }>>((all, t) => {
      t.players.filter((p) => p.mult > 0 && p.points > 0).forEach((p) => {
        (all[p.id] = all[p.id] || { p, owners: [] }).owners.push({ id: t.id, mult: p.mult });
      });
      return all;
    }, {})
  ).sort((a, b) => b.p.points - a.p.points || b.owners.length - a.owners.length).slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="title-page">{tx(`الجولة ${data.week}`, `Gameweek ${data.week}`)}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className={`inline-flex items-center gap-2 font-bold ${playing ? 'text-down' : 'text-mute'}`}>
            {playing && <span className="w-2.5 h-2.5 rounded-full bg-down animate-pulse" aria-hidden />}
            {status}
          </span>
          <span className="text-sm text-mute">{tx('آخر تحديث', 'Updated')} <span className="num">{new Date(data.updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></span>
        </p>
        {over && deadline}
        {failed && <p role="alert" className="text-sm text-gold font-semibold mt-1">{tx('تعذّر آخر تحديث، وسأعيد المحاولة تلقائياً.', 'The last update failed. Retrying automatically.')}</p>}
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <h2 className="title">{tx('الترتيب', 'Table')}</h2>
          <div role="group" className="inline-flex rounded-lg bg-raise p-1">
            {(['total', 'points'] as const).map((k) => (
              <button key={k} onClick={() => setBy(k)} aria-pressed={by === k} className={`min-h-[40px] px-4 rounded-md text-sm font-semibold ${by === k ? 'bg-lime text-on-lime' : ''}`}>{k === 'total' ? tx('الموسم', 'Season') : tx('الجولة', 'Gameweek')}</button>
            ))}
          </div>
        </div>
        <ol>
          {teams.map((t) => {
            const manager = managers.find((m) => m.player.id === t.id);
            if (!manager) return null;
            const counted = t.players.filter((p) => p.mult > 0);
            const waiting = counted.filter((p) => p.phase === 'waiting').length;
            const now = counted.filter((p) => p.phase === 'playing').length;
            const captain = t.players.find((p) => p.mult > 1) ?? t.players.find((p) => p.role === 'C');
            const expanded = open === t.id;
            return (
              <li key={t.id} className="border-b border-line last:border-0">
                <button onClick={() => setOpen(expanded ? null : t.id)} aria-expanded={expanded} className="w-full text-start flex items-center gap-3 py-3">
                  <span className="w-7 shrink-0 text-center">
                    <span className="num text-2xl block leading-none">{placeBy(teams, (x) => x[by], t)}</span>
                    {by === 'total' && data.week! > 1 && <Move by={placeBy(teams, (x) => x.before, t) - placeBy(teams, (x) => x.total, t)} />}
                  </span>
                  <PlayerAvatar player={manager.player} size="sm" />
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold truncate">{nameOf(t.id)}</span>
                    <span className="block text-xs sm:text-sm text-mute">
                      {captain && <span className="whitespace-nowrap">{tx('الكابتن', 'Captain')} <bdi className="text-ink">{captain.name}</bdi> <span className="num text-ink">{captain.phase === 'waiting' ? '–' : captain.points * Math.max(1, captain.mult)}</span></span>}
                      {now > 0 && <span className="whitespace-nowrap text-down font-semibold ms-3">{tx(`${now} في الملعب`, `${now} playing`)}</span>}
                      {waiting > 0 && <span className="whitespace-nowrap ms-3">{tx(`باقي ${waiting}`, `${waiting} to play`)}</span>}
                    </span>
                    {t.chip && CHIP[t.chip] && <span className="block mt-1"><ChipTag chip={CHIP[t.chip]} /></span>}
                  </span>
                  <span className="text-center">
                    <span className="num text-3xl text-lime block leading-none">{t.points}</span>
                    <span className="text-xs text-mute">{t.cost ? tx(`بعد خصم ${t.cost}`, `after -${t.cost}`) : tx('الجولة', 'GW')}</span>
                  </span>
                  <span className="text-center w-14">
                    <span className="num text-2xl block leading-none">{t.total}</span>
                    <span className="text-xs text-mute">{tx('الموسم', 'Season')}</span>
                  </span>
                </button>
                {expanded && (
                  <div className="pb-4">
                    <PitchView starters={t.players.filter((p) => !p.benched)} bench={t.players.filter((p) => p.benched)} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <p className="text-xs text-mute mt-3">{tx('اضغط على أي لاعب لترى تشكيلته. البونص والتبديلات التلقائية متوقعة حتى تُعتمد النتيجة.', 'Tap a manager for the lineup. Bonus and automatic substitutions are provisional until results are final.')}</p>
      </section>

      <div className="grid md:grid-cols-2 gap-4 items-start">
        {impact.length > 0 && (
          <section className="card">
            <h2 className="title">{tx('من صنع الفارق', 'Who made the difference')}</h2>
            <ul>
              {impact.map(({ p, owners }) => (
                <li key={p.id} className="flex items-center gap-3 py-3 border-b border-line last:border-0">
                  <span className="num text-3xl w-10 text-center text-lime">{p.points}</span>
                  <span className="min-w-0">
                    <span className="block font-bold"><bdi>{p.name}</bdi> <span aria-label={tx(`${p.goals} أهداف و${p.assists} صناعة`, `${p.goals} goals, ${p.assists} assists`)}>{'⚽'.repeat(p.goals)}{'🅰️'.repeat(p.assists)}</span></span>
                    <span className="block text-sm text-mute">{owners.map((o) => nameOf(o.id) + (o.mult > 1 ? ` ×${o.mult}` : '')).join(tx('، ', ', '))}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="card">
          <h2 className="title">{tx('المباريات', 'Matches')}</h2>
          <ul>
            {data.fixtures.map((f) => (
              <li key={f.id} dir="ltr" className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2.5 border-b border-line last:border-0">
                <span className="font-bold text-end">{f.home}</span>
                {f.phase === 'waiting'
                  ? <span className="text-sm text-mute w-28 text-center" dir="auto">{f.kickoff ? time(f.kickoff) : tx('مؤجلة', 'Postponed')}</span>
                  : <span className="w-28 text-center"><span className={`num text-2xl ${f.phase === 'playing' ? 'text-down' : ''}`}>{f.homeGoals} - {f.awayGoals}</span>{f.phase === 'playing' && <span className="num text-sm text-down ms-2">{f.minutes}&#39;</span>}</span>}
                <span className="font-bold">{f.away}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
