import { NextResponse } from 'next/server';
import fplTeams from '@/data/fplTeams.json';
import { liveData } from '../../../../scripts/liveData';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Shared by everyone for 45 seconds, so many visitors cost one request to FPL. */
export async function GET() {
  try {
    return NextResponse.json(await liveData(fplTeams), {
      headers: { 'Cache-Control': 'public, max-age=0, s-maxage=45, stale-while-revalidate=60' },
    });
  } catch (error) {
    console.error('Live points failed:', error);
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }
}
