import playersData from '@/data/players.json';
import weeksData from '@/data/weeks.json';
import { Player, WeeklyScore } from '@/types';

/* Raw data access for the admin page. Public pages read from utils/league.ts. */

export const getPlayers = (): Player[] =>
  [...(playersData.players as Player[])].sort((a, b) => b.totalPoints - a.totalPoints);

export const getWeekData = (week: number): WeeklyScore[] =>
  [...((weeksData as unknown as Record<string, WeeklyScore[]>)[`week${week}`] || [])].sort(
    (a, b) => b.points - a.points
  );

export const getTotalWeeks = (): number => Object.keys(weeksData).length;
