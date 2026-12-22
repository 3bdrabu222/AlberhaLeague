import { headers } from 'next/headers';

/** True only when the site runs on this computer and is opened from it, not on Vercel or over Wi-Fi. */
export async function isLocal() {
  if (process.env.VERCEL) return false;
  const host = (await headers()).get('host') || '';
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}
