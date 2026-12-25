import { Headline } from '@/utils/news';

/* Links to press-conference coverage. Only the headline is shown; the article stays on its own site. */

const FEEDS = [
  { source: 'Fantasy Football Scout', url: 'https://www.fantasyfootballscout.co.uk/feed/', host: 'fantasyfootballscout.co.uk' },
  { source: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/football/premier-league/rss.xml', host: 'bbc.co.uk' },
  { source: 'Sky Sports', url: 'https://www.skysports.com/rss/11661', host: 'skysports.com' },
];
const WANTED = /team news|injur|press conference|ruled out|sidelined|suspen|\bdoubt(s|ful)?\b|fitness/i;
const DAYS = 6;

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const plain = (s: string) =>
  s.replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(\w+);/g, (all, n) => NAMED[n] ?? all)
    .replace(/<[^>]+>/g, '').trim();
const tag = (item: string, name: string) => plain(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(item)?.[1] ?? '');

export const readFeed = (xml: string, source: string, host: string, now = Date.now()): Headline[] =>
  (xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? []).flatMap((item) => {
    const title = tag(item, 'title'), link = tag(item, 'link'), at = new Date(tag(item, 'pubDate'));
    if (!WANTED.test(title) || isNaN(at.getTime()) || now - at.getTime() > DAYS * 864e5) return [];
    try {
      const url = new URL(link);
      if (url.protocol !== 'https:' || !(url.hostname === host || url.hostname.endsWith(`.${host}`))) return [];
      return [{ title, link: url.href, source, at: at.toISOString() }];
    } catch { return []; }
  });

/** A site that does not answer is simply left out. */
export async function headlines(): Promise<Headline[]> {
  const lists = await Promise.all(FEEDS.map(async ({ source, url, host }) => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store', signal: AbortSignal.timeout(6000) });
      return res.ok ? readFeed(await res.text(), source, host) : [];
    } catch { return []; }
  }));
  return lists.flat().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
}
