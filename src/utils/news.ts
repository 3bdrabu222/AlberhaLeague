/* Player news from the official FPL data, told in Arabic and English. */

type Text = [ar: string, en: string];
export type NewsKind = 'out' | 'banned' | 'doubt' | 'back' | 'left';
export interface PlayerNews {
  id: number;
  name: string;
  club: string;
  kind: NewsKind;
  text: Text;
  /** Chance of playing the coming gameweek, when FPL gives one. */
  chance: number | null;
  at: string;
  /** Share of all FPL managers who own the player. */
  popularity: number;
}
export interface Headline { title: string; link: string; source: string; at: string }
export interface NewsData { week: number | null; deadline: string | null; players: PlayerNews[]; headlines: Headline[] }

export const KINDS: Record<NewsKind, { icon: string; name: Text }> = {
  out: { icon: '🚑', name: ['غائب', 'Out'] },
  banned: { icon: '🟥', name: ['موقوف', 'Suspended'] },
  doubt: { icon: '⚠️', name: ['مشكوك فيه', 'Doubtful'] },
  back: { icon: '✅', name: ['عاد جاهزاً', 'Back and fit'] },
  left: { icon: '✈️', name: ['غادر', 'Left'] },
};

const PART: Record<string, string> = {
  hamstring: 'العضلة الخلفية', thigh: 'الفخذ', quad: 'عضلة الفخذ الأمامية', knee: 'الركبة', ankle: 'الكاحل', hip: 'الورك', foot: 'القدم', toe: 'إصبع القدم',
  back: 'الظهر', shoulder: 'الكتف', groin: 'أعلى الفخذ', calf: 'بطة الساق', achilles: 'وتر أخيل', shin: 'قصبة الساق', leg: 'الساق', wrist: 'الرسغ', hand: 'اليد',
  finger: 'إصبع اليد', arm: 'الذراع', elbow: 'الكوع', rib: 'الأضلاع', chest: 'الصدر', head: 'الرأس', neck: 'الرقبة', eye: 'العين', facial: 'الوجه', face: 'الوجه',
  abdominal: 'البطن', pelvis: 'الحوض', heel: 'الكعب', ligament: 'الأربطة',
};
const REASON: Record<string, string> = {
  'muscular injury': 'إصابة عضلية', 'muscle injury': 'إصابة عضلية', 'unspecified injury': 'إصابة لم يُعلن نوعها', concussion: 'ارتجاج في الرأس', knock: 'كدمة', illness: 'مرض',
  'lack of match fitness': 'ينقصه الاستعداد البدني', 'personal reasons': 'ظروف شخصية', 'international duty': 'مع منتخب بلاده', 'not included in squad': 'خارج قائمة الفريق',
};
const MONTH: Record<string, string> = {
  jan: 'يناير', feb: 'فبراير', mar: 'مارس', apr: 'أبريل', may: 'مايو', jun: 'يونيو', jul: 'يوليو', aug: 'أغسطس', sep: 'سبتمبر', oct: 'أكتوبر', nov: 'نوفمبر', dec: 'ديسمبر',
};
const dayAr = (day: string, month: string) => `${Number(day)} ${MONTH[month.slice(0, 3).toLowerCase()] ?? month}`;

const reasonAr = (reason: string): string | null => {
  const key = reason.toLowerCase().replace(/\.$/, '').trim();
  if (REASON[key]) return REASON[key];
  const part = /^(\w+) injury$/.exec(key)?.[1];
  return part && PART[part] ? `إصابة في ${PART[part]}` : null;
};
const outlookAr = (outlook: string): string | null => {
  if (/unknown return date/i.test(outlook)) return 'موعد عودته غير معروف';
  const back = /expected back (\d+) (\w+)/i.exec(outlook);
  if (back) return `متوقع أن يعود ${dayAr(back[1], back[2])}`;
  const chance = /(\d+)% chance/i.exec(outlook);
  return chance ? `فرصة مشاركته ${chance[1]}%` : null;
};

/** Anything FPL words in a new way stays in English rather than being guessed. */
export const tellNews = (news: string): Text => {
  const raw = news.trim();
  const banned = /^suspended until (\d+) (\w+)/i.exec(raw);
  if (banned) return [`موقوف حتى ${dayAr(banned[1], banned[2])}`, raw];
  const move = /^has (?:joined|returned to) (.+?)(?: (on loan|permanently).*)?\.?$/i.exec(raw);
  if (move) return [`انتقل إلى ${move[1]}${/loan/i.test(move[2] ?? '') ? ' معاراً' : ''}`, raw];
  if (/free agent/i.test(raw)) return ['ترك ناديه بعد انتهاء عقده', raw];
  const [reason, ...rest] = raw.split(' - ');
  const first = reasonAr(reason);
  if (!first) return [raw, raw];
  const second = outlookAr(rest.join(' - '));
  return [second ? `${first}. ${second}.` : `${first}.`, raw];
};

interface Boot {
  elements: { id: number; web_name: string; team: number; status: string; news: string; news_added: string | null; chance_of_playing_next_round: number | null; selected_by_percent: string }[];
  teams: { id: number; short_name: string }[];
  events: { id: number; deadline_time: string; is_next: boolean; is_current: boolean }[];
}

const KIND: Record<string, NewsKind> = { i: 'out', n: 'out', s: 'banned', d: 'doubt', u: 'left' };

export const playerNews = (boot: Boot): PlayerNews[] => {
  const club = Object.fromEntries(boot.teams.map((t) => [t.id, t.short_name]));
  // A player counts as "back" when his flag was cleared after the last deadline.
  const since = boot.events.find((e) => e.is_current)?.deadline_time ?? '';
  return boot.elements.flatMap((e): PlayerNews[] => {
    if (!e.news_added) return [];
    const base = { id: e.id, name: e.web_name, club: club[e.team] ?? '', chance: e.chance_of_playing_next_round, at: e.news_added, popularity: Number(e.selected_by_percent) || 0 };
    if (e.news && KIND[e.status]) return [{ ...base, kind: KIND[e.status], text: tellNews(e.news) }];
    if (!e.news && e.status === 'a' && since && new Date(e.news_added) > new Date(since)) return [{ ...base, kind: 'back', text: ['متاح للعب من جديد.', 'Available again.'] }];
    return [];
  });
};
