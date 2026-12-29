'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { PageTitle } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import { Cup, SEED_WEEK, Side, Tie, buildCup, cup, cupWeeks, seedsNow } from '@/utils/cup';
import { WEEKS, getManager, managers } from '@/utils/league';

const BEAT = 1100;
const byes = 2 ** cupWeeks.length - managers.length;

export default function CupPage() {
  const { tx, translatePlayerName } = useLanguage();
  const name = (id: number) => translatePlayerName(getManager(id)!.player.name);
  const [trial, setTrial] = useState<Cup | null>(null);
  /** How many names are out of the hat; null when no draw is playing. */
  const [out, setOut] = useState<number | null>(null);
  const shownCup = cup ?? trial;
  const total = shownCup?.drawn.length ?? 0;

  useEffect(() => {
    if (out === null) return;
    const timer = setTimeout(() => setOut(out >= total ? null : out + 1), BEAT);
    return () => clearTimeout(timer);
  }, [out, total]);

  const draw = () => {
    if (!cup) setTrial(buildCup(seedsNow, Math.random));
    setOut(0);
  };

  const roundName = (r: number): string => {
    const fromEnd = cupWeeks.length - 1 - r;
    if (fromEnd === 0) return tx('النهائي', 'Final');
    if (fromEnd === 1) return tx('نصف النهائي', 'Semi-finals');
    if (fromEnd === 2) return tx('ربع النهائي', 'Quarter-finals');
    return tx(`الدور ${r + 1}`, `Round ${r + 1}`);
  };
  const weeksText = (w: number[]) => (w.length > 1 ? tx(`الجولتان ${w[0]} و${w[1]}`, `Gameweeks ${w[0]} and ${w[1]}`) : tx(`الجولة ${w[0]}`, `Gameweek ${w[0]}`));

  const hidden = (id: number) => out !== null && shownCup!.drawn.indexOf(id) >= out;
  const row = (s: Side | null, t: Tie, waiting: string) => {
    if (!s || hidden(s.id)) {
      return (
        <div className="flex items-center gap-3 h-14 px-3 text-mute">
          <span className={`w-10 h-10 rounded-full border-2 border-dashed border-line flex items-center justify-center font-score text-xl ${s ? 'animate-pulse' : ''}`}>؟</span>
          <span className="text-sm">{s ? tx('في الصندوق...', 'In the hat...') : waiting}</span>
        </div>
      );
    }
    const lost = t.winner !== null && t.winner !== s.id;
    const played = s.scores.some((v) => v !== null);
    return (
      <div className={`flex items-center gap-3 h-14 px-3 ${lost ? 'opacity-45' : ''} ${out !== null && shownCup!.drawn.includes(s.id) ? 'animate-[pop_.45s_ease-out]' : ''}`}>
        <PlayerAvatar player={getManager(s.id)!.player} className={t.winner === s.id ? '!border-lime' : ''} />
        <span className="flex-1 min-w-0 font-bold text-sm leading-tight">{name(s.id)}</span>
        {played && s.scores.length > 1 && <span className="num text-sm text-mute">{s.scores.map((v) => v ?? '–').join(' + ')}</span>}
        {played && <span className={`num text-3xl ${t.winner === s.id ? 'text-lime' : ''}`}>{s.total}</span>}
      </div>
    );
  };

  const champion = shownCup && cup ? cup.champion : null;

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{tx('كأس الدوري', 'The league cup')}</PageTitle>
        <p className="text-mute mt-1">{tx('خروج المغلوب. ترتيبك في الدوري لا يحميك هنا.', 'Knockout. Your league position won’t protect you here.')}</p>
      </div>

      {champion !== null && (
        <section className="card !border-gold flex items-center gap-5">
          <PlayerAvatar player={getManager(champion)!.player} size="lg" className="!border-gold" />
          <div>
            <div className="text-sm text-mute">{tx('بطل الكأس', 'Cup winner')}</div>
            <div className="title-page">🏆 {name(champion)}</div>
          </div>
        </section>
      )}

      {!cup && (
        <section className="card space-y-4">
          <div>
            <h2 className="title">{tx(`القرعة بعد الجولة ${SEED_WEEK}`, `The draw follows gameweek ${SEED_WEEK}`)}</h2>
            <p className="text-sm text-mute">
              {tx('القرعة الرسمية تظهر هنا وحدها. وحتى ذلك الوقت جرّب قرعة تجريبية بالترتيب الحالي، ونتيجتها لا تُحتسب.', 'The official draw will appear here by itself. Until then, try a practice draw from today’s table. It doesn’t count.')}
            </p>
          </div>
          <button onClick={draw} disabled={out !== null} className="btn-lime disabled:opacity-50">{trial ? tx('قرعة تجريبية أخرى', 'Another practice draw') : tx('جرّب القرعة', 'Try the draw')}</button>
        </section>
      )}
      {cup && WEEKS < cupWeeks[1 % cupWeeks.length][0] && (
        <button onClick={draw} disabled={out !== null} className="btn-lime disabled:opacity-50">{tx('شاهد القرعة', 'Watch the draw')}</button>
      )}

      {shownCup && (
        <section aria-label={tx('جدول الكأس', 'Bracket')}>
          {!cup && <p className="text-sm text-gold font-semibold mb-3">{tx('قرعة تجريبية، وليست الرسمية', 'Practice draw, not the official one')}</p>}
          <div className="grid lg:grid-flow-col lg:auto-cols-fr gap-6">
            {shownCup.rounds.map((ties, r) => (
              <div key={r} className="flex flex-col">
                <h2 className="title !text-2xl">{roundName(r)}</h2>
                <p className="text-sm text-mute mb-3">{weeksText(cupWeeks[r])}</p>
                <div className="flex-1 flex flex-col justify-around gap-3">
                  {ties.map((t, i) => (
                    <div key={i} className={`rounded-xl border bg-panel overflow-hidden ${r === shownCup.rounds.length - 1 ? 'border-gold' : 'border-line'}`}>
                      {row(t.a, t, tx('ينتظر الفائز', 'Awaiting winner'))}
                      <div className="border-t border-line" />
                      {t.bye
                        ? <div className="flex items-center h-14 px-3 text-sm text-mute">{tx('تأهل مباشرة لمركزه في الدوري', 'Straight through on league position')}</div>
                        : row(t.b, t, tx('ينتظر الفائز', 'Awaiting winner'))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <h2 className="title mb-3">{tx('القواعد', 'The rules')}</h2>
        <ul className="space-y-2 text-sm list-disc ps-5">
          <li>
            {byes === 0
              ? tx(`القرعة تشمل الجميع بعد الجولة ${SEED_WEEK}.`, `Everyone goes in the hat after gameweek ${SEED_WEEK}.`)
              : byes === 1
                ? tx(`من يتصدر الدوري بعد الجولة ${SEED_WEEK} يتأهل مباشرة إلى الدور التالي، والبقية بالقرعة.`, `The leader after gameweek ${SEED_WEEK} skips the first round. Everyone else goes in the hat.`)
                : tx(`أصحاب المراكز من 1 إلى ${byes} بعد الجولة ${SEED_WEEK} يتأهلون مباشرة إلى الدور التالي، والبقية بالقرعة.`, `The top ${byes} after gameweek ${SEED_WEEK} skip the first round. Everyone else goes in the hat.`)}
          </li>
          <li>{tx('الفائز هو صاحب المجموع الأعلى في جولات المواجهة، بعد خصم الانتقالات.', 'The higher total over the tie’s gameweeks wins, after transfer hits.')}</li>
          <li>{tx('عند التعادل يفوز صاحب أعلى جولة منهما، ثم صاحب المركز الأفضل في الدوري وقت القرعة.', 'If level, the best single gameweek decides, then the higher league place at the draw.')}</li>
          <li>{tx('النتائج تتحدث وحدها بعد اعتماد كل جولة.', 'Results update by themselves once each gameweek is final.')}</li>
        </ul>
        <ul className="grid sm:grid-cols-3 gap-3 mt-5">
          {cupWeeks.map((w, r) => (
            <li key={r} className="rounded-lg bg-raise p-3"><span className="block font-bold">{roundName(r)}</span><span className="text-sm text-mute">{weeksText(w)}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
