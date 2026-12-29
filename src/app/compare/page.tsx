'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { PageTitle, Score } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import { compareSquads } from '@/utils/squads';
import { WEEKS, Manager, getManager, headToHead, managers, pointsAr, pointsEn, weeks } from '@/utils/league';

export default function Compare() {
  const { tx, translatePlayerName } = useLanguage();
  const [a, setA] = useState(managers[0].player.id);
  const [b, setB] = useState(managers[1].player.id);
  const A = getManager(a)!;
  const B = getManager(b)!;
  const duel = headToHead(A, B);
  const gap = Math.abs(A.total - B.total);
  const leader = A.total >= B.total ? A : B;
  const squads = compareSquads(a, b, WEEKS);
  const name = (m: Manager) => translatePlayerName(m.player.name);

  const pick = (side: 'a' | 'b', id: number) => {
    // Choosing the other side's manager swaps them.
    if (side === 'a') { if (id === b) setB(a); setA(id); }
    else { if (id === a) setA(b); setB(id); }
  };

  const rows: { label: string; get: (m: Manager) => number; show?: (n: number) => string; low?: boolean }[] = [
    { label: tx('المجموع', 'Total'), get: (m) => m.total },
    { label: tx('المتوسط', 'Average'), get: (m) => m.avg, show: (n) => n.toFixed(1) },
    { label: tx('آخر 5 جولات', 'Last 5 average'), get: (m) => m.form, show: (n) => n.toFixed(1) },
    { label: tx('أعلى جولة', 'Best week'), get: (m) => m.best },
    { label: tx('أسوأ جولة', 'Worst week'), get: (m) => m.worst },
    { label: tx('جولات فاز بها', 'Weeks won'), get: (m) => m.wins },
    { label: tx('خصم الانتقالات', 'Transfer hits'), get: (m) => m.hits, show: (n) => (n ? `-${n}` : '0'), low: true },
  ];

  const side = (m: Manager, key: 'a' | 'b', score: number, ahead: boolean) => (
    <div className="flex flex-col items-center gap-3 min-w-0">
      <PlayerAvatar player={m.player} size="lg" className={ahead ? '!border-lime' : ''} />
      <select
        value={m.player.id}
        onChange={(e) => pick(key, Number(e.target.value))}
        className="select text-sm text-center"
        aria-label={key === 'a' ? tx('اللاعب الأول', 'First manager') : tx('اللاعب الثاني', 'Second manager')}
      >
        {managers.map((o) => <option key={o.player.id} value={o.player.id}>{name(o)}</option>)}
      </select>
      <span className={`num text-7xl sm:text-8xl leading-none ${ahead ? 'text-lime' : 'text-mute'}`}><Score value={score} /></span>
      <span className="text-sm text-mute -mt-2">{tx('جولات تفوّق فيها', 'gameweeks won')}</span>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{tx('المواجهات المباشرة', 'Head to head')}</PageTitle>
        <p className="text-mute mt-1">{tx('كل جولة مباراة: من يجمع نقاطاً أكثر يفوز بها.', 'Every gameweek is a match: whoever scores more wins it.')}</p>
      </div>

      <section className="card">
        <div className="grid grid-cols-2 gap-6 sm:gap-16 mb-6">
          {side(A, 'a', duel.winA, duel.winA > duel.winB)}
          {side(B, 'b', duel.winB, duel.winB > duel.winA)}
        </div>
        <p className="rounded-lg bg-raise px-4 py-3 mb-4 text-center font-bold sm:text-lg">
          {gap
            ? <>{tx(`${name(leader)} متقدم بفارق `, `${name(leader)} leads by `)}<span className="text-lime">{tx(pointsAr(gap), pointsEn(gap))}</span></>
            : tx('متعادلان في مجموع النقاط', 'Level on total points')}
        </p>
        {duel.draws > 0 && <p className="text-center text-sm text-mute mb-4">{tx(`التعادلات: ${duel.draws}`, `Draws: ${duel.draws}`)}</p>}

        {/* Week-by-week margin: above the line for one manager, below for the other */}
        <div className="flex h-36 gap-[2px] sm:gap-1 mb-1">
          {weeks.map((_, i) => {
            const ea = A.entries[i], eb = B.entries[i];
            const d = ea && eb ? ea.net - eb.net : 0;
            const h = `${Math.min(100, (Math.abs(d) / 50) * 100)}%`;
            return (
              <div key={i} className="flex-1 flex flex-col" title={ea && eb ? `${tx('الجولة', 'GW')} ${i + 1}: ${name(A)} ${ea.net}, ${name(B)} ${eb.net}` : undefined}>
                <div className="flex-1 flex items-end border-b border-mute">{d > 0 && <div className="w-full bg-lime rounded-t" style={{ height: h }} />}</div>
                <div className="flex-1">{d < 0 && <div className="w-full bg-gold rounded-b" style={{ height: h }} />}</div>
                <span className="num text-xs text-mute text-center">{i + 1}</span>
              </div>
            );
          })}
        </div>
        <p className="flex flex-wrap gap-x-5 text-sm text-mute mb-6">
          <span><span className="inline-block w-3 h-3 rounded-sm bg-lime" /> {tx(`تفوق ${name(A)}`, `${name(A)} ahead`)}</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-gold" /> {tx(`تفوق ${name(B)}`, `${name(B)} ahead`)}</span>
        </p>

        <dl>
          {rows.map((r) => {
            const x = r.get(A), y = r.get(B);
            const show = r.show || String;
            const better = (p: number, q: number) => (r.low ? p < q : p > q);
            return (
              <div key={r.label} className="grid grid-cols-[1fr_auto_1fr] items-center border-t border-line py-2 text-center">
                <dd><span className={`num text-2xl ${better(x, y) ? 'text-lime' : 'text-mute'}`}>{show(x)}</span></dd>
                <dt className="text-sm order-none w-32">{r.label}</dt>
                <dd><span className={`num text-2xl ${better(y, x) ? 'text-lime' : 'text-mute'}`}>{show(y)}</span></dd>
              </div>
            );
          })}
        </dl>
      </section>

      {squads && (
        <section className="card">
          <h2 className="title">{tx(`الفرق بين التشكيلتين في الجولة ${WEEKS}`, `Where the gameweek ${WEEKS} squads differ`)}</h2>
          <p className="text-sm text-mute mb-4">{tx(`عدد اللاعبين المشتركين: ${squads.shared.length} من 15`, `${squads.shared.length} of 15 players in common`)}</p>
          <div className="grid grid-cols-2 gap-4 sm:gap-10">
            {([[A, squads.onlyA], [B, squads.onlyB]] as const).map(([m, list]) => (
              <div key={m.player.id} className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base mb-1">{tx(`عند ${name(m)} فقط`, `Only ${name(m)}`)}</h3>
                <ul>
                  {list.map((p) => (
                    <li key={p.id} className={`flex justify-between gap-2 border-b border-line py-1.5 text-sm ${p.mult ? '' : 'text-mute'}`}>
                      <span className="truncate">{p.name}{p.mult === 0 && tx(' (دكة)', ' (bench)')}</span>
                      <span className="num text-base">{p.points * Math.max(1, p.mult)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <h2 className="title">{tx('من عقدة من؟', 'Who owns whom?')}</h2>
        <p className="text-sm text-mute mb-4">
          {tx('الرقم هو عدد الجولات التي تفوق فيها صاحب الصف على صاحب العمود. اضغط أي خانة لفتح المواجهة.', 'Each number is how many gameweeks the row beat the column. Tap a cell to open that duel.')}
        </p>
        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <table className="w-full border-separate border-spacing-1">
            <thead>
              <tr>
                <td />
                {managers.map((m) => <th key={m.player.id} title={name(m)} aria-label={name(m)}><PlayerAvatar player={m.player} size="xs" /></th>)}
              </tr>
            </thead>
            <tbody>
              {managers.map((r) => (
                <tr key={r.player.id}>
                  <th className="text-start text-xs sm:text-sm font-semibold pe-1 min-w-[4rem]">{name(r)}</th>
                  {managers.map((c) => {
                    if (r === c) return <td key={c.player.id} />;
                    const h = headToHead(r, c);
                    const tone = h.winA > h.winB ? 'bg-lime text-on-lime' : h.winA < h.winB ? 'bg-raise text-down' : 'bg-raise text-ink';
                    return (
                      <td key={c.player.id} className="p-0">
                        <button
                          onClick={() => { setA(r.player.id); setB(c.player.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                          className={`w-full min-w-[2rem] h-11 rounded-md font-score font-bold text-xl ${tone}`}
                          aria-label={`${name(r)} ${h.winA}, ${name(c)} ${h.winB}`}
                        >
                          {h.winA}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
