import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { get } from '../../../../scripts/syncSquads';
import { SEASON_WEEKS, WEEKS, getManager, league } from '@/utils/league';
import { Calls, PredictData } from '@/utils/predictions';
import { hasStore, pairs, redis } from '@/utils/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const MAX_TRIES = 8;
const LOCK_SECONDS = 15 * 60;
const NEXT = WEEKS + 1;
const season = league.season.replace(/[^0-9A-Za-z]+/g, '-');
const weekKey = (week: number) => `predict:${season}:${week}`;
const PINS = 'predict:pins';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

let known: { at: number; deadline: string | null } | null = null;
/** Official deadline of the coming gameweek, or null when there is none to call. */
async function deadlineOf(): Promise<string | null> {
  if (NEXT > SEASON_WEEKS) return null;
  if (known && Date.now() - known.at < 10 * 60 * 1000) return known.deadline;
  const boot = await get('bootstrap-static/');
  if (!boot) throw new Error('FPL data is unavailable');
  // Between seasons the site and FPL can be a year apart.
  const year = /\d{4}/.exec(league.season)?.[0];
  const same = !year || boot.events[0].deadline_time.startsWith(year);
  known = { at: Date.now(), deadline: same ? boot.events[NEXT - 1]?.deadline_time ?? null : null };
  return known.deadline;
}
const isClosed = (deadline: string | null) => !deadline || Date.now() >= new Date(deadline).getTime();

export async function GET() {
  if (!hasStore()) return NextResponse.json({ enabled: false });
  try {
    const weeks = Array.from({ length: Math.min(NEXT, SEASON_WEEKS) }, (_, i) => i + 1);
    const [deadline, [pins, ...rows]] = await Promise.all([deadlineOf(), redis(['HKEYS', PINS], ...weeks.map((w) => ['HGETALL', weekKey(w)]))]);
    const closed = isClosed(deadline);
    const calls: Calls = {};
    let made: number[] = [];
    weeks.forEach((w, i) => {
      const saved = pairs(rows[i]);
      if (w === NEXT) made = Object.keys(saved).map(Number);
      if (Object.keys(saved).length && (w < NEXT || closed)) {
        calls[w] = Object.fromEntries(Object.entries(saved).map(([id, v]) => { const { win, last } = JSON.parse(v); return [id, { win, last }]; }));
      }
    });
    const body: PredictData = { enabled: true, week: NEXT, deadline, closed, known: pins.map(Number), made, calls };
    return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Predictions failed:', error);
    return fail('unavailable', 503);
  }
}

const hash = (pin: string, salt: string) => scryptSync(pin, salt, 32);

export async function POST(request: NextRequest) {
  if (!hasStore()) return fail('off', 404);
  const body = await request.json().catch(() => null);
  const { id, win, last, pin } = body ?? {};
  const isManager = (v: unknown) => typeof v === 'number' && !!getManager(v);
  if (!isManager(id) || !isManager(win) || !isManager(last) || win === last || typeof pin !== 'string' || !/^\d{4,8}$/.test(pin)) return fail('bad-request', 400);

  try {
    if (isClosed(await deadlineOf())) return fail('closed', 409);

    // Counted before the check, so guessing in parallel does not help.
    const tries = `predict:tries:${id}`;
    const [count] = await redis(['INCR', tries], ['EXPIRE', tries, LOCK_SECONDS, 'NX']);
    if (count > MAX_TRIES) return fail('wait', 429);

    const salt = randomBytes(16).toString('hex');
    const [, saved] = await redis(['HSETNX', PINS, id, `${salt}.${hash(pin, salt).toString('hex')}`], ['HGET', PINS, id]);
    const [savedSalt, savedHash] = String(saved).split('.');
    if (!timingSafeEqual(hash(pin, savedSalt), Buffer.from(savedHash, 'hex'))) return fail('wrong-pin', 401);

    await redis(['HSET', weekKey(NEXT), id, JSON.stringify({ win, last, at: new Date().toISOString() })], ['DEL', tries]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Saving a prediction failed:', error);
    return fail('unavailable', 503);
  }
}
