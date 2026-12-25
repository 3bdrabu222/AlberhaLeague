import { cup, SEED_WEEK } from '@/utils/cup';
import {
  Chip, Manager, SEASON_WEEKS, WEEKS, byAr, chipPlays, getManager, losersOf, managers, movement, pointsAr, pointsEn, weekAvg, weeks, weeksAr, weeksEn, winnersOf,
} from '@/utils/league';
import { regrets, tellRegret } from '@/utils/regrets';
import { Pick, getSquad } from '@/utils/squads';
import { copies } from '@/utils/twins';

/*
 * The league newspaper. Every line is written from saved results: the jokes are fixed, the facts are not.
 * Wordings rotate by gameweek, so an old issue always reads the same.
 */

type Text = [ar: string, en: string];
export interface Story { id: number; label: Text; headline: Text; body: Text }
export interface Issue {
  week: number;
  lead: Story;
  stories: Story[];
  ads: Text[];
  weather: Text;
  table: { id: number; rank: number; points: number; total: number; move: number }[];
}

const CHIP_AR: Record<Chip, string> = { Wildcard: 'الوايلد كارد', 'Bench Boost': 'البنش بوست', 'Free Hit': 'الفري هت', 'Triple Captain': 'التريبل كابتن' };

const ar = (id: number) => { const p = getManager(id)!.player; return p.nameAr || p.name; };
const en = (id: number) => getManager(id)!.player.name;
const both = (ids: number[]): Text => [ids.map(ar).join(' و'), ids.map(en).join(' & ')];
/** Points as text, safe for zero and negative scores. */
const scored = (n: number): Text => (n > 0 ? [pointsAr(n), pointsEn(n)] : n === 0 ? ['صفر', 'zero'] : ['أقل من صفر', 'less than zero']);

/** "In a row" agrees with its number. */
const rowAr = (n: number) => (n === 1 ? 'جولة واحدة' : n === 2 ? 'جولتين متتاليتين' : `${weeksAr(n)} متتالية`);

export function issueOf(week: number): Issue {
  const turn = <T,>(options: T[]): T => options[week % options.length];
  const rows = weeks[week - 1];
  const entry = (id: number) => rows.find((e) => e.id === id);
  const ordered = [...managers].sort((a, b) => a.ranks[week - 1] - b.ranks[week - 1]);
  const topOf = (w: number) => managers.filter((m) => m.ranks[w - 1] === 1).map((m) => m.player.id);
  const gapAt = (w: number) => { const c = managers.map((m) => m.cum[w - 1]).sort((a, b) => b - a); return c[0] - (c[1] ?? c[0]); };
  const gap = gapAt(week);
  const captainPoints = (id: number) => { const c = getSquad(id, week)?.captain; return c ? c.points * Math.max(1, c.mult) : 0; };

  const found: (Story & { news: number })[] = [];
  const add = (news: number, id: number, label: Text, headline: Text, body: Text) => found.push({ news, id, label, headline, body });

  // The winner
  const win = winnersOf(week);
  const winner = win[0];
  const runnerUp = rows.find((e) => e.rank > 1);
  const margin = runnerUp ? winner.net - runnerUp.net : 0;
  const W = both(win.map((e) => e.id));
  if (win.length > 1) {
    add(70, winner.id, ['بطل الجولة', 'Winner'],
      [`الجولة بالنصف: ${W[0]}`, `Shared spoils: ${W[1]}`],
      [`${pointsAr(winner.net)} لكل واحد، ولا أحد يستطيع أن يتباهى وحده.`, `${pointsEn(winner.net)} each, so nobody gets to brag alone.`]);
  } else {
    const captain = getSquad(winner.id, week)?.captain;
    const streak = (() => { let n = 0; while (week - n > 0 && winnersOf(week - n).some((e) => e.id === winner.id)) n++; return n; })();
    const R: Text = runnerUp ? [ar(runnerUp.id), en(runnerUp.id)] : ['', ''];
    const headline: Text = streak >= 2
      ? turn<Text>([[`${W[0]} مرة أخرى! هل من منافس؟`, `${W[1]} again! Anyone else?`], [`${W[0]} يكررها، والبقية تتفرج`, `${W[1]} does it again while the rest watch`]])
      : winner.net >= 100
        ? turn<Text>([[`${W[0]} يكسر المئة ويكسر الخواطر`, `${W[1]} breaks 100, and a few hearts`], [`مئوية ${W[0]} تُسكت القروب`, `${W[1]}’s hundred silences the group chat`]])
        : margin >= 15
          ? turn<Text>([[`${W[0]} يلعب وحده، والبقية ضيوف شرف`, `${W[1]} plays alone, the rest are guests`], [`جولة من طرف واحد اسمه ${W[0]}`, `A one-name gameweek: ${W[1]}`]])
          : margin <= 3 && runnerUp
            ? turn<Text>([[`${W[0]} يخطف الجولة من فم ${R[0]}`, `${W[1]} snatches it from ${R[1]}`], [`شعرة تفصل ${W[0]} عن ${R[0]}`, `A hair between ${W[1]} and ${R[1]}`]])
            : turn<Text>([
              [`${W[0]} بطل الجولة، والتواضع مؤجل`, `${W[1]} wins the week, modesty postponed`],
              [`${W[0]} يحصد الجولة، والقروب يدفع الثمن`, `${W[1]} takes the week, the group chat pays`],
              [`الليلة ليلة ${W[0]}`, `The night belongs to ${W[1]}`],
            ]);
    add(streak >= 2 || winner.net >= 100 || margin >= 15 ? 80 : margin <= 3 ? 65 : 57, winner.id, ['بطل الجولة', 'Winner'], headline, [
      `${pointsAr(winner.net)}${runnerUp ? `، بفارق ${pointsAr(margin)} عن ${R[0]}` : ''}.${captain && captainPoints(winner.id) >= 10 ? ` الكابتن ${captain.name} وحده جاب ${captainPoints(winner.id)}.` : ''}${winner.chip ? ` نذكّر القراء أنه استخدم ${CHIP_AR[winner.chip]}.` : ''}`,
      `${pointsEn(winner.net)}${runnerUp ? `, ${margin} clear of ${R[1]}` : ''}.${captain && captainPoints(winner.id) >= 10 ? ` Captain ${captain.name} alone brought ${captainPoints(winner.id)}.` : ''}${winner.chip ? ` Readers are reminded this took a ${winner.chip}.` : ''}`,
    ]);
  }

  // The top of the table
  const leaders = topOf(week);
  if (week === SEASON_WEEKS) {
    const L = both(leaders);
    add(200, leaders[0], ['بطل الدوري', 'Champion'], [`${L[0]} بطل الدوري!`, `${L[1]} wins the league!`],
      [`${pointsAr(ordered[0].cum[week - 1])} بعد ${weeksAr(week)}. انتهى النقاش حتى الموسم القادم.`, `${pointsEn(ordered[0].cum[week - 1])} after ${weeksEn(week)}. The debate is closed until next season.`]);
  } else if (week > 1) {
    const before = topOf(week - 1);
    const fresh = leaders.filter((id) => !before.includes(id));
    if (fresh.length) {
      const N = both(fresh), O = both(before);
      add(100, fresh[0], ['عاجل', 'Breaking'],
        leaders.length > 1 ? [`القمة لا تتسع للجميع: ${both(leaders)[0]}`, `Crowded at the top: ${both(leaders)[1]}`]
          : turn<Text>([[`انقلاب في القمة: ${N[0]} يجلس على الكرسي`, `Coup at the top: ${N[1]} takes the chair`], [`${N[0]} متصدر، و${O[0]} يبحث عن السبب`, `${N[1]} leads, ${O[1]} looks for reasons`]]),
        gap > 0 ? [`الصدارة تنتقل من ${O[0]} بفارق ${pointsAr(gap)}.`, `The lead leaves ${O[1]}, by ${pointsEn(gap)}.`] : ['تساوٍ كامل في النقاط على القمة.', 'Dead level on points at the top.']);
    } else if (leaders.length === 1) {
      const change = gap - gapAt(week - 1);
      const held = (() => { let n = 0; while (week - n > 0 && topOf(week - n).includes(leaders[0])) n++; return n; })();
      const L = both(leaders);
      const chaser = ordered[1];
      if (change <= -10) add(58, chaser.player.id, ['سباق اللقب', 'Title race'],
        turn<Text>([[`${L[0]} يسمع خطوات خلفه`, `${L[1]} hears footsteps`], [`القمة تهتز، و${ar(chaser.player.id)} يبتسم`, `The top wobbles and ${en(chaser.player.id)} smiles`]]),
        [`نقص الفارق ${pointsAr(-change)} في جولة واحدة، وصار ${pointsAr(gap)}.`, `The gap shrank by ${-change} in one week, down to ${gap}.`]);
      else if (change >= 10) add(48, leaders[0], ['سباق اللقب', 'Title race'],
        turn<Text>([[`${L[0]} يبتعد، ومن خلفه يحتاج منظاراً`, `${L[1]} pulls away, bring binoculars`], [`هل بدأ ${L[0]} حجز مكان الكأس؟`, `Is ${L[1]} clearing a shelf already?`]]),
        [`الفارق في القمة صار ${pointsAr(gap)}، بعد ${rowAr(held)} في الصدارة.`, `The gap at the top is now ${gap}, after ${weeksEn(held)} in a row in front.`]);
      else add(22, leaders[0], ['سباق اللقب', 'Title race'],
        turn<Text>([[`لا جديد في القمة: ${L[0]} ما زال هناك`, `No news at the top: ${L[1]} still there`], [`${L[0]} يدفع إيجار الصدارة لجولة أخرى`, `${L[1]} renews the lease on first place`]]),
        [`${rowAr(held)} في الصدارة، والفارق ${pointsAr(gap)}.`, `${weeksEn(held)} in a row on top, ${pointsEn(gap)} clear.`]);
    }
  }

  // The wooden spoon
  const low = losersOf(week);
  if (low[0].id !== winner.id) {
    const S = both(low.map((e) => e.id));
    const below = Math.round(weekAvg[week - 1] - low[0].net);
    add(50, low[0].id, ['الملعقة الخشبية', 'Wooden spoon'],
      low.length > 1 ? [`ملعقة واحدة لا تكفي: ${S[0]}`, `One spoon is not enough: ${S[1]}`]
        : turn<Text>([
          [`${S[0]} يستلم الملعقة ويسأل عن الصحن`, `${S[1]} gets the spoon, asks for a bowl`],
          [`مفاجأة: ${S[0]} شارك في الجولة فعلاً`, `Shock: ${S[1]} did take part this week`],
          [`${S[0]} يحرس القاع بكل أمانة`, `${S[1]} guards the bottom faithfully`],
          [`الملعقة تختار ${S[0]}`, `The spoon chooses ${S[1]}`],
        ]),
      [`${scored(low[0].net)[0]} فقط، تحت متوسط الدوري ${byAr(pointsAr(below))}.`, `Just ${scored(low[0].net)[1]}, ${below} below the league average.`]);
  }

  // The decision of the week nobody wants to discuss
  const pain = regrets.find((r) => r.week === week);
  if (pain && pain.lost >= 6) {
    const A = ar(pain.id), E = en(pain.id);
    const headline: Text = {
      captain: turn<Text>([[`شارة ${A} تضيع في الطريق`, `${E}’s armband gets lost`], [`${A} وكابتنه: قصة حب من طرف واحد`, `${E} and that captain: a one-sided love story`]]),
      bench: turn<Text>([[`${A} يكرم ضيوفه ويُجلس ${pain.good.name} على الدكة`, `${E} offers ${pain.good.name} a seat, on the bench`], [`دكة ${A} تطالب بحقوقها`, `${E}’s bench demands its rights`]]),
      sale: turn<Text>([[`${A} يبيع ${pain.good.name}، و${pain.good.name} يرد`, `${E} sells ${pain.good.name}, ${pain.good.name} replies`], [`صفقة العمر، لكن للطرف الآخر: ${A}`, `Deal of the century, for the other side: ${E}`]]),
      hit: turn<Text>([[`${A} يدفع ليخسر`, `${E} pays to lose`], [`${A} يتبرع بنقاطه للصالح العام`, `${E} donates points to charity`]]),
    }[pain.kind];
    add(44 + pain.lost, pain.id, ['حادث مؤسف', 'Sad news'], headline,
      [`${tellRegret(pain)[0]} الخسارة: ${pointsAr(pain.lost)}.`, `${tellRegret(pain)[1]} Cost: ${pointsEn(pain.lost)}.`]);
  }

  // Chips that made or ruined a week
  const chips = chipPlays.filter((c) => c.week === week);
  const hero = chips[0], flop = chips[chips.length - 1];
  if (hero && hero.gain >= 15) add(42 + hero.gain / 2, hero.id, ['ضربة معلم', 'Masterstroke'],
    turn<Text>([[`${ar(hero.id)} يلعب ${CHIP_AR[hero.chip]} في الوقت الصحيح`, `${en(hero.id)} times the ${hero.chip} perfectly`], [`${CHIP_AR[hero.chip]} يبتسم ل${ar(hero.id)}`, `The ${hero.chip} smiles on ${en(hero.id)}`]]),
    [`${pointsAr(hero.net)}، فوق متوسط الدوري ${byAr(pointsAr(Math.round(hero.gain)))}.`, `${pointsEn(hero.net)}, ${Math.round(hero.gain)} above the league average.`]);
  if (flop && flop.gain <= -5) add(46 - flop.gain, flop.id, ['خاصية ضائعة', 'Chip wasted'],
    turn<Text>([[`${ar(flop.id)} يحرق ${CHIP_AR[flop.chip]} ولا يتدفأ`, `${en(flop.id)} burns the ${flop.chip} for no heat`], [`وداعاً ${CHIP_AR[flop.chip]}، لم يعرفك ${ar(flop.id)} جيداً`, `Farewell ${flop.chip}, ${en(flop.id)} hardly knew you`]]),
    [`لعب الخاصية وجاب ${scored(flop.net)[0]}، تحت المتوسط ${byAr(pointsAr(Math.round(-flop.gain)))}.`, `Played the chip for ${scored(flop.net)[1]}, ${Math.round(-flop.gain)} below average.`]);

  // Table movers
  if (week > 1) {
    const moves = managers.map((m) => ({ id: m.player.id, by: movement(m, week), to: m.ranks[week - 1] })).sort((a, b) => b.by - a.by);
    const up = moves[0], down = moves[moves.length - 1];
    if (up.by >= 2) add(38 + up.by * 4, up.id, ['المصعد', 'Going up'],
      turn<Text>([[`${ar(up.id)} يأخذ المصعد، والبقية على الدرج`, `${en(up.id)} takes the lift, the rest the stairs`], [`${ar(up.id)} يقفز ولا يعتذر`, `${en(up.id)} jumps the queue`]]),
      [`صعد ${up.by === 2 ? 'مركزين' : `${up.by} مراكز`} دفعة واحدة، وصار في المركز ${up.to}.`, `Up ${up.by} places at once, now in position ${up.to}.`]);
    if (down.by <= -2) add(37 - down.by * 4, down.id, ['هبوط اضطراري', 'Emergency landing'],
      turn<Text>([[`${ar(down.id)} ينزل بدون مظلة`, `${en(down.id)} drops without a parachute`], [`شوهد ${ar(down.id)} وهو ينزل مسرعاً`, `${en(down.id)} seen heading down fast`]]),
      [`خسر ${down.by === -2 ? 'مركزين' : `${-down.by} مراكز`} في جولة واحدة، وصار في المركز ${down.to}.`, `Lost ${-down.by} places in one week, now in position ${down.to}.`]);
  }

  // A scorer nobody else had
  const squads = managers.flatMap((m) => { const s = getSquad(m.player.id, week); return s ? [{ id: m.player.id, picks: [...s.starters, ...s.bench] }] : []; });
  const gem = squads
    .flatMap((s) => s.picks.filter((p) => p.mult > 0 && !squads.some((o) => o !== s && o.picks.some((q) => q.id === p.id))).map((p) => ({ id: s.id, p })))
    .sort((a, b) => b.p.points - a.p.points)[0] as { id: number; p: Pick } | undefined;
  if (gem && gem.p.points >= 10) add(30 + gem.p.points, gem.id, ['اكتشاف', 'Discovery'],
    turn<Text>([[`${ar(gem.id)} يملك ${gem.p.name}، والبقية يملكون الأعذار`, `${en(gem.id)} has ${gem.p.name}, the rest have excuses`], [`${gem.p.name}: السر الذي أخفاه ${ar(gem.id)}`, `${gem.p.name}, the secret ${en(gem.id)} kept`]]),
    [`${pointsAr(gem.p.points)} من لاعب لا يوجد في أي تشكيلة أخرى في الدوري.`, `${pointsEn(gem.p.points)} from a player no other squad in the league has.`]);

  // Copy and paste
  const copy = copies.find((c) => c.week === week);
  if (copy) add(36, copy.id, ['نسخ ولصق', 'Copy and paste'],
    turn<Text>([[`${ar(copy.id)} يعجبه ذوق ${ar(copy.from)}`, `${en(copy.id)} admires ${en(copy.from)}’s taste`], [`ضبط ${ar(copy.id)} متلبساً بتشكيلة ${ar(copy.from)}`, `${en(copy.id)} caught with ${en(copy.from)}’s homework`]]),
    [`تعاقد مع ${copy.name} بعد ${ar(copy.from)} ${byAr(weeksAr(copy.after))}. قد تكون صدفة.`, `Signed ${copy.name} ${weeksEn(copy.after)} after ${en(copy.from)}. Could be a coincidence.`]);

  // The cup
  if (cup && week === SEED_WEEK) add(90, cup.drawn[0], ['كأس الدوري', 'League cup'], ['القرعة قالت كلمتها', 'The draw has spoken'],
    [`أول من خرج من الصندوق: ${ar(cup.drawn[0])} ضد ${ar(cup.drawn[1] ?? cup.drawn[0])}.`, `First out of the hat: ${en(cup.drawn[0])} against ${en(cup.drawn[1] ?? cup.drawn[0])}.`]);
  cup?.rounds.forEach((round, r) => round.forEach((tie) => {
    if (tie.bye || tie.winner === null || !tie.a || !tie.b || tie.weeks[tie.weeks.length - 1] !== week) return;
    const [w, l] = tie.winner === tie.a.id ? [tie.a, tie.b] : [tie.b, tie.a];
    const final = r === cup!.rounds.length - 1;
    add(final ? 150 : 60, w.id, ['كأس الدوري', 'League cup'],
      final ? [`الكأس ل${ar(w.id)}!`, `${en(w.id)} lifts the cup!`] : [`${ar(w.id)} يرسل ${ar(l.id)} إلى البيت`, `${en(w.id)} sends ${en(l.id)} home`],
      [`${w.total} مقابل ${l.total} في مجموع المواجهة.`, `${w.total} to ${l.total} on aggregate.`]);
  }));

  // Best news first. A manager gets a second story only when the page would look empty.
  found.sort((a, b) => b.news - a.news);
  const page: typeof found = [];
  for (const s of found) if (page.length < 5 && !page.some((p) => p.id === s.id)) page.push(s);
  for (const s of found) if (page.length < 5 && !page.includes(s)) page.push(s);
  const [lead, ...stories] = page.sort((a, b) => b.news - a.news);

  // Small ads
  const ads: Text[] = [];
  const captains = squads.flatMap(({ id }) => { const c = getSquad(id, week)!.captain; return c ? [{ id, c }] : []; }).sort((a, b) => a.c.points - b.c.points);
  if (captains[0] && captains[0].c.points <= 4) ads.push([
    `مفقود: نقاط الكابتن. آخر من كان مسؤولاً عنها ${captains[0].c.name}، وجاب ${scored(captains[0].c.points)[0]}. المتضرر: ${ar(captains[0].id)}.`,
    `Lost: captain points. Last trusted to ${captains[0].c.name}, who scored ${scored(captains[0].c.points)[1]}. Owner: ${en(captains[0].id)}.`,
  ]);
  const flops = squads.flatMap(({ id, picks }) => {
    const before = week > 1 ? getSquad(id, week - 1) : null;
    if (!before || entry(id)?.chip === 'Free Hit' || getManager(id)!.entries[week - 2]?.chip === 'Free Hit') return [];
    const had = new Set([...before.starters, ...before.bench].map((p) => p.id));
    return picks.filter((p) => !had.has(p.id)).map((p) => ({ id, p }));
  }).sort((a, b) => a.p.points - b.p.points);
  if (flops[0] && flops[0].p.points <= 3) ads.push([
    `للبيع: ${flops[0].p.name}، استخدام جولة واحدة، جاب ${scored(flops[0].p.points)[0]}. المعلن: ${ar(flops[0].id)}.`,
    `For sale: ${flops[0].p.name}, one week old, scored ${scored(flops[0].p.points)[1]}. Seller: ${en(flops[0].id)}.`,
  ]);
  const wasted = squads.filter(({ id }) => entry(id)?.chip !== 'Bench Boost').map(({ id }) => ({ id, n: getSquad(id, week)!.benchPoints })).sort((a, b) => b.n - a.n)[0];
  if (wasted && wasted.n >= 8) ads.push([
    `مطلوب: من يذكّر ${ar(wasted.id)} أن على دكته ${pointsAr(wasted.n)} لم يلعب بها.`,
    `Wanted: someone to tell ${en(wasted.id)} about the ${pointsEn(wasted.n)} left on the bench.`,
  ]);

  const second = ordered[1]?.player.id;
  const weather: Text = week === SEASON_WEEKS ? ['صحو تام. انتهى الموسم، ولا أعذار بعد اليوم.', 'Clear skies. The season is over and so are the excuses.']
    : gap <= 10 ? [`عاصفة في القمة: الفارق ${gap ? pointsAr(gap) : 'صفر'}، ويُنصح بربط الأحزمة.`, `Storm at the top: the gap is ${gap || 'zero'}, fasten your seatbelts.`]
      : gap <= 35 ? [`رياح نشطة في القمة: الفارق ${pointsAr(gap)}، و${ar(second)} يقترب.`, `Strong winds at the top: ${pointsEn(gap)} between first and ${en(second)}.`]
        : [`أجواء هادئة عند ${ar(leaders[0])}، وغبار كثيف على البقية. الفارق ${pointsAr(gap)}.`, `Calm for ${en(leaders[0])}, dust storms for the rest. The gap is ${pointsEn(gap)}.`];

  return {
    week, lead, stories, ads, weather,
    table: ordered.map((m: Manager) => ({ id: m.player.id, rank: m.ranks[week - 1], points: entry(m.player.id)?.net ?? 0, total: m.cum[week - 1], move: movement(m, week) })),
  };
}

const saved: Record<number, Issue> = {};
export const issue = (week: number = WEEKS) => (saved[week] ??= issueOf(week));
