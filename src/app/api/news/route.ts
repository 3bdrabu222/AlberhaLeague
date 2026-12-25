import { NextResponse } from 'next/server';
import { get } from '../../../../scripts/syncSquads';
import { headlines } from '@/utils/headlines';
import { NewsData, playerNews } from '@/utils/news';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Shared by everyone for 10 minutes. */
export async function GET() {
  try {
    const [boot, links] = await Promise.all([get('bootstrap-static/'), headlines()]);
    if (!boot) throw new Error('FPL data is unavailable');
    const next = boot.events.find((e: { is_next: boolean }) => e.is_next);
    const body: NewsData = { week: next?.id ?? null, deadline: next?.deadline_time ?? null, players: playerNews(boot), headlines: links };
    return NextResponse.json(body, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=600' } });
  } catch (error) {
    console.error('News failed:', error);
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }
}
