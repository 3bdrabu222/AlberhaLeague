'use client';

import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Chip, Manager, WEEKS, managers } from '@/utils/league';

export type Phase = 'done' | 'playing' | 'waiting';
export interface LivePlayer {
  id: number; name: string; club: string; pos: number; mult: number; role: 'C' | 'V' | null; cameOn: boolean; benched: boolean;
  points: number; minutes: number; phase: Phase; goals: number; assists: number;
}
export interface LiveTeam { id: number; before: number; cost: number; chip: string | null; /** After the transfer hit; the official site shows points + cost. */ points: number; total: number; players: LivePlayer[] }
export interface Live {
  week: number | null; settled: boolean; updated: string;
  upcoming: { week: number; deadline: string } | null;
  fixtures: { id: number; home: string; away: string; homeGoals: number | null; awayGoals: number | null; kickoff: string | null; minutes: number; phase: Phase }[];
  teams: LiveTeam[];
}
export const LIVE_CHIP: Record<string, Chip> = { wildcard: 'Wildcard', bboost: 'Bench Boost', freehit: 'Free Hit', '3xc': 'Triple Captain' };

/** One manager in the table as it stands right now. */
export interface LiveRow { m: Manager; points: number; cost: number; total: number; gap: number; rank: number; move: number; chip: Chip | null }

interface LiveState {
  data: Live | null;
  failed: boolean;
  reload: () => void;
  /** A match is being played right now. */
  playing: boolean;
  /** Every match of the gameweek is over. */
  over: boolean;
  /** The current gameweek is not among the saved results yet, from its deadline until it is final and saved. */
  open: boolean;
  /** Current table, or null when the saved one is the right one to show. */
  table: LiveRow[] | null;
}

const MINUTE = 60_000;
const LiveContext = createContext<LiveState | undefined>(undefined);

/** Totals start from the saved results, so live numbers always lead to the same final table. */
const withSavedTotals = (live: Live): Live => {
  const week = live.week;
  if (!week || week - 1 > WEEKS) return live;
  return {
    ...live,
    teams: live.teams.map((t) => {
      const m = managers.find((x) => x.player.id === t.id);
      if (!m) return t;
      const before = m.cum[week - 2] ?? 0;
      return { ...t, before, total: before + t.points };
    }),
  };
};

const rankIn = (all: LiveTeam[], score: (t: LiveTeam) => number, t: LiveTeam) => 1 + all.filter((o) => score(o) > score(t)).length;

function buildTable(live: Live): LiveRow[] | null {
  const top = Math.max(...live.teams.map((t) => t.total));
  const rows = managers.map((m): LiveRow | null => {
    const t = live.teams.find((x) => x.id === m.player.id);
    if (!t) return null;
    const rank = rankIn(live.teams, (x) => x.total, t);
    return { m, points: t.points, cost: t.cost, total: t.total, gap: top - t.total, rank, move: rankIn(live.teams, (x) => x.before, t) - rank, chip: (t.chip && LIVE_CHIP[t.chip]) || null };
  });
  // A table with someone missing would be wrong, so keep the saved one.
  if (rows.some((r) => !r)) return null;
  return (rows as LiveRow[]).sort((a, b) => b.total - a.total || b.points - a.points);
}

/** One shared source of live points, so every page shows the same numbers. */
export function LiveProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Live | null>(null);
  const [failed, setFailed] = useState(false);
  const asked = useRef(0);

  const reload = useCallback(async () => {
    asked.current = Date.now();
    try {
      const res = await fetch('/api/live', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      setData(withSavedTotals(await res.json()));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    // Every minute while a match is on or due, every five otherwise, and at once when the phone is unlocked.
    const due = () => data?.fixtures?.some((f) => f.phase === 'playing' || (f.phase === 'waiting' && f.kickoff && new Date(f.kickoff).getTime() - Date.now() < 5 * MINUTE)) ?? false;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - asked.current >= (due() ? 1 : 5) * MINUTE - 2000) reload();
    };
    const wake = () => {
      if (document.visibilityState === 'visible' && Date.now() - asked.current > MINUTE / 4) reload();
    };
    const timer = setInterval(check, MINUTE / 4);
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [data, reload]);

  const state = useMemo((): LiveState => {
    const fixtures = data?.fixtures ?? [];
    const open = !!data?.week && data.week > WEEKS;
    const started = fixtures.some((f) => f.phase !== 'waiting');
    return {
      data, failed, reload, open,
      playing: fixtures.some((f) => f.phase === 'playing'),
      over: fixtures.length > 0 && fixtures.every((f) => f.phase === 'done'),
      table: data && open && started ? buildTable(data) : null,
    };
  }, [data, failed, reload]);

  return <LiveContext.Provider value={state}>{children}</LiveContext.Provider>;
}

export const useLive = () => {
  const context = useContext(LiveContext);
  if (!context) throw new Error('useLive must be used within a LiveProvider');
  return context;
};
