import { NextRequest, NextResponse } from 'next/server';
import { isLocal } from '@/utils/localOnly';
import { scoutData } from '../../../../scripts/scoutData';

const KEEP = 10 * 60 * 1000;
let saved: { at: number; data: unknown } | null = null;

export async function GET(request: NextRequest) {
  if (!(await isLocal())) return new NextResponse(null, { status: 404 });
  try {
    const fresh = request.nextUrl.searchParams.has('fresh');
    if (fresh || !saved || Date.now() - saved.at > KEEP) saved = { at: Date.now(), data: await scoutData() };
    return NextResponse.json(saved.data);
  } catch (error) {
    console.error('Scout failed:', error);
    return NextResponse.json({ error: 'offline' }, { status: 502 });
  }
}
