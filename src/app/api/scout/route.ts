import { NextRequest, NextResponse } from 'next/server';
import fplTeams from '@/data/fplTeams.json';
import league from '@/data/league.json';
import { canScout } from '@/utils/scoutAccess';
import { scoutData } from '../../../../scripts/scoutData';

export const maxDuration = 30;

const KEEP = 10 * 60 * 1000;
const PRIVATE = { 'Cache-Control': 'private, no-store' };
let saved: { at: number; data: unknown } | null = null;

export async function GET(request: NextRequest) {
  if (!(await canScout())) return new NextResponse(null, { status: 404, headers: PRIVATE });
  try {
    const fresh = request.nextUrl.searchParams.has('fresh');
    if (fresh || !saved || Date.now() - saved.at > KEEP) saved = { at: Date.now(), data: await scoutData(fplTeams, league.chipDeadline) };
    return NextResponse.json(saved.data, { headers: PRIVATE });
  } catch (error) {
    console.error('Scout failed:', error);
    return NextResponse.json({ error: 'offline' }, { status: 502, headers: PRIVATE });
  }
}
