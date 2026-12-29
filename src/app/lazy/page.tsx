'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { PageTitle } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import { PitchView } from '@/components/SquadView';
import { WEEKS, countAr, getManager, managers, pointsAr, pointsEn, weeksAr, weeksEn } from '@/utils/league';
import { Lazy, NIGHTS, bestNight, nightOf } from '@/utils/lazy';

const playersAr = (n: number) => countAr(n, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعباً');
const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;

export default function LazyTwin() {
  const { tx, translatePlayerName } = useLanguage();
  const [week, setWeek] = useState(1);
  const [who, setWho] = useState(managers[0]?.player.id);
  const { lazies, byGain, mixed, upset } = nightOf(week);
  const player = (id: number) => getManager(id)!.player;
  const name = (id: number) => translatePlayerName(player(id).name);
  const names = (ids: number[]) => ids.map(name).join(tx(' و', ' & '));

  const me = lazies.find((l) => l.id === who) ?? lazies[0];
  if (!me) return <p className="card text-center">{tx('تظهر النسخ الكسولة بعد حفظ جولتين.', 'The lazy twins appear once two gameweeks are saved.')}</p>;

  const worst = byGain[0], best = byGain[byGain.length - 1];
  const verdict = (l: Lazy) =>
    l.gain < 0
      ? tx(`لو نمت لكان أفضل لك ${countAr(-l.gain, 'بنقطة واحدة', 'بنقطتين', 'نقاط', 'نقطة').replace(/^(\d)/, 'بـ$1')}.`, `Sleeping would have earned you ${pointsEn(-l.gain)} more.`)
      : l.gain === 0
        ? tx('كل هذا التعب، والنتيجة نفسها!', 'All that work for the same score!')
        : tx(`تعبك كله أضاف ${pointsAr(l.gain)}، أي ${(l.gain / l.path.length).toFixed(1)} في الجولة منذ ذلك اليوم.`, `All your work added ${pointsEn(l.gain)}, or ${(l.gain / l.path.length).toFixed(1)} a week since then.`);

  const sorted = [...me.squad].sort((a, b) => b.points - a.points);
  const star = sorted[0], dead = [...me.squad.slice(0, 11)].sort((a, b) => a.points - b.points)[0];
  const slept = me.path.length;
  const dream = bestNight(me.id);
  const reach = Math.max(1, ...me.path.map((p) => Math.abs(p.gain)));
  const hasLoss = me.path.some((p) => p.gain < 0);

  const victims = upset && (upset.victims.length === lazies.length - 1 && upset.victims.length > 1 ? tx('الجميع', 'everyone') : names(upset.victims));
  const headline = upset && (upset.climbed
    ? tx(`لو نام ${name(upset.id)} لتجاوز ${victims}`, `Asleep, ${name(upset.id)} would have passed ${victims}`)
    : tx(`نسخة ${name(upset.id)} النائمة تتفوق على ${victims}`, `${name(upset.id)}'s sleeping team is ahead of ${victims}`));

  const send = () => {
    const text = [
      `🦥 *${tx('نسختك الكسولة', 'Your lazy twin')}*`,
      tx(`ماذا لو نمنا كلنا بعد الجولة ${week}؟ (النتائج حتى الجولة ${WEEKS})`, `What if we had all fallen asleep after gameweek ${week}? (up to gameweek ${WEEKS})`),
      '',
      ...[...byGain].reverse().map((l) => `${name(l.id)}: ${l.real} ${tx('ونسخته النائمة', 'vs asleep')} ${l.lazy} (\u200E${signed(l.gain)})`),
      ...(headline ? ['', `😴 ${headline}!`] : []),
      `${window.location.origin}/lazy`,
    ].join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const hero = (l: Lazy, title: string, tone: string) => (
    <div className="card !p-4 flex items-center gap-4">
      <PlayerAvatar player={player(l.id)} size="lg" />
      <div className="flex-1 min-w-0">
        <div className="text-sm text-mute">{title}</div>
        <div className="font-bold text-lg">{name(l.id)}</div>
        <div className="text-sm text-mute">{tx(`جمع ${l.real}، ونسخته النائمة ${l.lazy}`, `${l.real}, asleep ${l.lazy}`)}</div>
      </div>
      <span dir="ltr" className={`num text-5xl ${tone}`}>{signed(l.gain)}</span>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{tx('نسختك الكسولة', 'Your lazy twin')}</PageTitle>
        <p className="text-mute mt-1">{tx('ماذا لو نمت بعد جولة معينة ولم تستيقظ حتى اليوم؟ بلا انتقالات، وبلا خواص، والكابتن نفسه كل جولة.', 'What if you had fallen asleep after a gameweek and never woken up? No transfers, no chips, the same captain every week.')}</p>
      </div>

      <section>
        <h2 className="title mb-3">{tx(`ماذا لو نمت بعد الجولة ${week}؟`, `Asleep after gameweek ${week}`)}</h2>
        <div className="grid grid-cols-8 sm:grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1.5" role="group" aria-label={tx('اختر الجولة التي تنام بعدها', 'Choose the gameweek to fall asleep after')}>
          {Array.from({ length: NIGHTS }, (_, i) => i + 1).map((w) => (
            <button
              key={w}
              onClick={() => setWeek(w)}
              aria-pressed={week === w}
              className={`h-11 rounded-lg font-score font-bold text-xl transition-colors ${week === w ? 'bg-lime text-on-lime' : 'bg-panel border border-line text-mute hover:text-ink'}`}
            >
              {w}
            </button>
          ))}
        </div>
        <p className="text-sm text-mute mt-2">{tx(`النقاط حتى الجولة ${week} كما هي، ثم تكمل التشكيلة وحدها حتى الجولة ${WEEKS}.`, `Points up to gameweek ${week} stay as they are; the squad then plays on alone to gameweek ${WEEKS}.`)}</p>
      </section>

      {upset && (
        <section className="card text-center">
          <div className="relative w-fit mx-auto mb-3">
            <PlayerAvatar player={player(upset.id)} size="xl" className="grayscale" />
            <span className="absolute -bottom-1 -end-2 text-5xl" aria-hidden>🦥</span>
          </div>
          <h2 className="title">{headline}</h2>
          <p className="text-mute mt-1">{tx(`مجموع نسخته ${pointsAr(upset.lazy)} دون أن يلمسها أحد منذ الجولة ${week}.`, `The team has ${pointsEn(upset.lazy)}, untouched since gameweek ${week}.`)}</p>
        </section>
      )}

      {lazies.length > 1 && (
        <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
          {hero(best, tx('🧠 أكثر من نفعه تعبه', '🧠 Best use of hard work'), 'text-lime')}
          {hero(worst, worst.gain < 0 ? tx('🤡 ضحية الاجتهاد', '🤡 Victim of hard work') : tx('🥱 أقل من نفعه تعبه', '🥱 Least from hard work'), worst.gain < 0 ? 'text-down' : 'text-gold')}
        </div>
      )}

      <button onClick={send} className="btn-lime">{tx('أرسلها للقروب', 'Send to the group')}</button>

      <section className="card">
        <h2 className="title">{tx('لو شاركت النسخ النائمة في الدوري', 'If the sleeping teams joined the league')}</h2>
        <ol className="mt-2">
          {mixed.map((r) => (
            <li key={`${r.id}${r.asleep}`} className="flex items-center gap-3 py-2 border-t border-line">
              <span className="num text-xl w-7 text-center text-mute">{1 + mixed.filter((o) => o.points > r.points).length}</span>
              <PlayerAvatar player={player(r.id)} size="xs" className={r.asleep ? 'grayscale opacity-70' : ''} />
              <span className={`flex-1 min-w-0 ${r.asleep ? 'text-mute' : 'font-bold'}`}>{r.asleep ? tx(`🦥 نسخة ${name(r.id)}`, `🦥 ${name(r.id)}, asleep`) : name(r.id)}</span>
              <span className={`num text-2xl ${r.asleep ? 'text-mute' : 'text-lime'}`}>{r.points}</span>
            </li>
          ))}
        </ol>
        {lazies.filter((l) => l.from > week).map((l) => (
          <p key={l.id} className="text-xs text-mute mt-3">{tx(`${name(l.id)} بدأ من الجولة ${l.from}، فنسخته نامت بعدها.`, `${name(l.id)} started in gameweek ${l.from}, so the lazy twin fell asleep after it.`)}</p>
        ))}
      </section>

      <section className="card space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <PlayerAvatar player={player(me.id)} size="md" className="!border-lime" />
          <select value={me.id} onChange={(e) => setWho(Number(e.target.value))} className="select flex-1 min-w-[10rem] font-bold" aria-label={tx('اختر اللاعب', 'Choose a manager')}>
            {lazies.map((l) => <option key={l.id} value={l.id}>{name(l.id)}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-3 text-center">
          <div><div className="num text-4xl sm:text-5xl text-lime">{me.real}</div><div className="text-sm text-mute">{tx('أنت', 'You')}</div></div>
          <div><div dir="ltr" className={`num text-4xl sm:text-5xl ${me.gain < 0 ? 'text-down' : ''}`}>{signed(me.gain)}</div><div className="text-sm text-mute">{tx('الفرق', 'Difference')}</div></div>
          <div><div className="num text-4xl sm:text-5xl text-mute">{me.lazy}</div><div className="text-sm text-mute">{tx('نسختك 🦥', 'Asleep 🦥')}</div></div>
        </div>
        <p className="text-center font-semibold">{verdict(me)}</p>

        <div>
          <h3 className="font-bold mb-1">{tx('الفرق بينكما بعد كل جولة', 'The gap after each gameweek')}</h3>
          <div className="flex h-36 gap-[2px] sm:gap-1">
            {me.path.map((p) => {
              const h = `${(Math.abs(p.gain) / reach) * 100}%`;
              return (
                <div key={p.week} className="flex-1 min-w-0 flex flex-col" title={`${tx('الجولة', 'GW')} ${p.week}: \u200E${signed(p.gain)}`}>
                  <div className="flex-1 flex items-end border-b border-mute">{p.gain > 0 && <div className="w-full bg-lime rounded-t" style={{ height: h }} />}</div>
                  {hasLoss && <div className="flex-1">{p.gain < 0 && <div className="w-full bg-down rounded-b" style={{ height: h }} />}</div>}
                  <span className={`num text-xs text-mute text-center ${me.path.length > 20 && p.week % 4 ? 'invisible' : ''}`}>{p.week}</span>
                </div>
              );
            })}
          </div>
          <p className="text-sm text-mute mt-1">
            {hasLoss && tx('الأحمر يعني أن نسختك النائمة كانت أمامك. ', 'Red means your sleeping team was ahead. ')}
            {me.beaten > 0 ? tx(`جمعت أكثر منك في ${weeksAr(me.beaten)} من ${slept}.`, `It outscored you in ${weeksEn(me.beaten)} of ${slept}.`) : tx('لم تتفوق عليك في أي جولة.', 'It never outscored you.')}
          </p>
        </div>

        <ul className="space-y-2">
          <li>⭐ {tx('نجم نسختك:', 'Its star:')} <bdi className="font-bold">{star.name}</bdi> {tx(`(${pointsAr(star.points)}${star.role === 'C' ? ' مع الشارة' : ''})`, `(${pointsEn(star.points)}${star.role === 'C' ? ' with the armband' : ''})`)}</li>
          <li>🪨 {tx('الحمل الثقيل:', 'Its dead weight:')} <bdi className="font-bold">{dead.name}</bdi> {tx(`(${pointsAr(dead.points)})`, `(${pointsEn(dead.points)})`)}</li>
          <li>🧳 {me.kept ? tx(`بقي معك ${playersAr(me.kept)} من أصل 15 في تلك التشكيلة.`, `${me.kept} of those 15 are still with you.`) : tx('لم يبقَ معك أحد من تلك التشكيلة.', 'None of those 15 are still with you.')}</li>
          {dream && dream.gain < 0 && <li>🛌 {tx(`أفضل وقت لنومك كان بعد الجولة ${dream.from}: كان مجموعك سيزيد ${pointsAr(-dream.gain)}.`, `Your best time to sleep was after gameweek ${dream.from}: ${pointsEn(-dream.gain)} more.`)}</li>}
          {dream && dream.gain >= 0 && <li>☕ {tx('مهما كانت الجولة التي تنام بعدها، لن تربح شيئاً. أحسنت بالسهر!', 'No gameweek would have been better to sleep after. Well stayed up!')}</li>}
        </ul>

        <div>
          <h3 className="font-bold">{tx(`تشكيلتك في الجولة ${me.squadWeek}`, `Your gameweek ${me.squadWeek} squad`)}</h3>
          <p className="text-sm text-mute mb-3">{tx('الرقم هو ما أعطاه كل لاعب لنسختك منذ ذلك اليوم. لاعب الدكة يُحسب فقط عندما يدخل بديلاً.', 'What each player has given your lazy team since. Bench players count only when they come on.')}{me.squadWeek < me.from && tx(` في الجولة ${me.from} لعبت فري هت، فعادت تشكيلتك السابقة.`, ` You played a Free Hit in gameweek ${me.from}, so your earlier squad came back.`)}</p>
          <PitchView starters={me.squad.slice(0, 11)} bench={me.squad.slice(11)} />
        </div>
      </section>
    </div>
  );
}
