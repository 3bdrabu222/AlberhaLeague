import { createHmac, scryptSync, timingSafeEqual } from 'crypto';
import { cookies, headers } from 'next/headers';

/*
 * Who may open the private scout page:
 * - this computer, while the project runs on localhost;
 * - on the published site, a device that has entered SCOUT_PASSWORD (set in Vercel, never in the code).
 */

export const COOKIE = 'scout';
export const REMEMBER = 180 * 24 * 60 * 60; // seconds
export const MIN_LENGTH = 12;

/** Without a long enough password the page stays closed on the published site. */
const password = () => {
  const value = process.env.SCOUT_PASSWORD?.trim() ?? '';
  return value.length >= MIN_LENGTH ? value : null;
};
export const isConfigured = () => password() !== null;

// Deliberately slow to compute, which makes guessing expensive. Changing the password signs every device out.
let known: { password: string; key: Buffer } | null = null;
const derive = (text: string) => scryptSync(text, 'alberha-scout', 32);
const key = () => {
  const value = password();
  if (!value) return null;
  if (known?.password !== value) known = { password: value, key: derive(value) };
  return known.key;
};

const sign = (expires: string, secret: Buffer) => createHmac('sha256', secret).update(expires).digest();

export function passwordMatches(attempt: string) {
  const secret = key();
  return !!secret && timingSafeEqual(derive(attempt.trim()), secret);
}

/** Expiry date plus a signature only this server can make. */
export function createPass() {
  const expires = String(Date.now() + REMEMBER * 1000);
  return `${expires}.${sign(expires, key()!).toString('hex')}`;
}

function validPass(pass: string | undefined) {
  const secret = key();
  const [, expires, signature] = /^(\d{13})\.([0-9a-f]{64})$/.exec(pass ?? '') ?? [];
  if (!secret || !expires) return false;
  return timingSafeEqual(Buffer.from(signature, 'hex'), sign(expires, secret)) && Number(expires) > Date.now();
}

/** True only when the site runs on this computer and is opened from it, not on Vercel or over Wi-Fi. */
export async function isLocal() {
  if (process.env.VERCEL) return false;
  const host = (await headers()).get('host') || '';
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}

export async function canScout() {
  return (await isLocal()) || validPass((await cookies()).get(COOKIE)?.value);
}
