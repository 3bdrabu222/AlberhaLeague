/* Small online store (Upstash Redis, added from the Storage tab in Vercel). Server side only. */

const url = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const hasStore = () => !!url() && !!token();

/** Runs Redis commands in one request and returns their results in order. */
export async function redis(...commands: (string | number)[][]): Promise<any[]> {
  const res = await fetch(`${url()}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`The store answered ${res.status}`);
  const answers: { result?: unknown; error?: string }[] = await res.json();
  return answers.map((a) => {
    if (a.error) throw new Error(a.error);
    return a.result;
  });
}

/** HGETALL answers with a flat list: field, value, field, value... */
export const pairs = (flat: string[] | null): Record<string, string> =>
  Object.fromEntries(Array.from({ length: (flat?.length ?? 0) / 2 }, (_, i) => [flat![i * 2], flat![i * 2 + 1]]));
