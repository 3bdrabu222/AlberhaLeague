import { NextRequest, NextResponse } from 'next/server';
import { COOKIE, REMEMBER, createPass, isConfigured, passwordMatches } from '@/utils/scoutAccess';

const WINDOW = 15 * 60 * 1000;
const PER_VISITOR = 5;
const IN_TOTAL = 50;

/** Recent wrong attempts. Kept in memory, so it slows guessing down; the long password is the real lock. */
let wrong: { who: string; at: number }[] = [];

const cookie = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' };

export async function POST(request: NextRequest) {
  if (!isConfigured()) return new NextResponse(null, { status: 404 });
  wrong = wrong.filter((w) => Date.now() - w.at < WINDOW);
  const who = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (wrong.length >= IN_TOTAL || wrong.filter((w) => w.who === who).length >= PER_VISITOR) {
    return NextResponse.json({ error: 'wait' }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const attempt = typeof body?.password === 'string' ? body.password.slice(0, 200) : '';
  if (!passwordMatches(attempt)) {
    wrong.push({ who, at: Date.now() });
    return NextResponse.json({ error: 'wrong' }, { status: 401 });
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set(COOKIE, createPass(), { ...cookie, maxAge: REMEMBER });
  return response;
}

/** Forget this device. */
export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(COOKIE, '', { ...cookie, maxAge: 0 });
  return response;
}
