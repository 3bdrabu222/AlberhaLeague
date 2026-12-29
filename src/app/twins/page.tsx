'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { PageTitle } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import { WEEKS, byAr, countAr, getManager, managers, weeksAr, weeksEn } from '@/utils/league';
import { compareSquads } from '@/utils/squads';
import { COPY_WINDOW, Copy, SQUAD_SIZE, copies, copyTable, likenessOf, pairs } from '@/utils/twins';

const playersAr = (n: number) => countAr(n, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعباً');
const timesAr = (n: number) => countAr(n, 'مرة واحدة', 'مرتين', 'مرات', 'مرة');
const share = (n: number) => Math.round((n / SQUAD_SIZE) * 100);

export default function Twins() {
  const { tx, translatePlayerName } = useLanguage();
  const [who, setWho] = useState(managers[0].player.id);
  const [all, setAll] = useState(false);
  const player = (id: number) => getManager(id)!.player;
  const name = (id: number) => translatePlayerName(player(id).name);

  const closest = pairs[0];
  const likeness = likenessOf(who);
  const twin = likeness[0], opposite = likeness[likeness.length - 1];
  const common = twin ? compareSquads(who, twin.id, WEEKS)?.shared ?? [] : [];
  const mine = copyTable.find((c) => c.id === who)!;
  // One line per signing, naming everyone who had made it first.
  const recent = copies.filter((c) => c.id === who).reduce<(Copy & { others: number[] })[]>((list, c) => {
    const same = list.find((x) => x.week === c.week && x.name === c.name);
    if (same) same.others.push(c.from); else list.push({ ...c, others: [] });
    return list;
  }, []);
  const copycat = copyTable[0];
  const idol = [...copyTable].sort((a, b) => b.followed - a.followed)[0];

  if (!closest || !twin) return <p className="card text-center">{tx('نحتاج لاعبين اثنين على الأقل.', 'This page needs at least two managers.')}</p>;

  const send = () => {
    const text = [
      `🧬 *${tx('توأمك في الدوري', 'Your league twin')}*`,
      tx(`${name(who)} توأمه ${name(twin.id)}: تشابه ${share(twin.avg)}% هذا الموسم.`, `${name(who)} and ${name(twin.id)}: ${share(twin.avg)}% alike this season.`),
      ...(mine.source ? [tx(`📋 وأكثر من يقلده: ${name(mine.source.id)} (${timesAr(mine.source.times)})`, `📋 Copies most from: ${name(mine.source.id)} (${mine.source.times})`)] : []),
      `${window.location.origin}/twins`,
    ].join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>{tx('توأمك في الدوري', 'Your league twin')}</PageTitle>
        <p className="text-mute mt-1">{tx('من يفكر مثلك؟ ومن ينظر في ورقتك؟', 'Who thinks like you? And who peeks at your paper?')}</p>
      </div>

      <section className="card text-center">
        <h2 className="text-mute font-semibold">{tx('أكثر تشكيلتين تشابهاً هذا الموسم', 'The most alike squads this season')}</h2>
        <div className="flex justify-center my-4">
          <PlayerAvatar player={player(closest.a)} size="xl" className="!border-lime" />
          <PlayerAvatar player={player(closest.b)} size="xl" className="!border-lime -ms-5" />
        </div>
        <p className="title">{name(closest.a)} {tx('و', '& ')}{name(closest.b)}</p>
        <p className="text-mute">
          {tx(`${closest.avg.toFixed(1)} من ${SQUAD_SIZE} لاعباً مشتركون في الجولة الواحدة، في المتوسط.`, `${closest.avg.toFixed(1)} of ${SQUAD_SIZE} players in common per gameweek, on average.`)}
        </p>
      </section>

      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label={tx('اختر لاعباً', 'Choose a manager')}>
        {managers.map((m) => (
          <button key={m.player.id} onClick={() => { setWho(m.player.id); setAll(false); }} aria-pressed={who === m.player.id} className={`btn !px-3 shrink-0 ${who === m.player.id ? 'bg-lime text-on-lime' : 'bg-raise text-ink hover:bg-line'}`}>
            <PlayerAvatar player={m.player} size="xs" />{name(m.player.id)}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <section className="card">
          <h2 className="title">{tx(`توأم ${name(who)}: ${name(twin.id)}`, `${name(who)}’s twin: ${name(twin.id)}`)}</h2>
          <p className="text-sm text-mute mb-4">
            {tx(`نسبة اللاعبين المشتركين كل الموسم. الأبعد عنه هو ${name(opposite.id)}.`, `Share of players in common over the season. The least alike is ${name(opposite.id)}.`)}
          </p>
          <ul className="space-y-3">
            {likeness.map((l, i) => (
              <li key={l.id} className="flex items-center gap-3">
                <PlayerAvatar player={player(l.id)} size="xs" />
                <span className="w-24 sm:w-32 text-sm font-semibold">{name(l.id)}</span>
                <span className="flex-1 h-3 rounded-full bg-raise overflow-hidden">
                  <span data-bar className={`block h-full rounded-full ${i ? 'bg-mute' : 'bg-lime'}`} style={{ width: `${share(l.avg)}%` }} />
                </span>
                <span className="num text-xl w-12 text-end">{share(l.avg)}%</span>
              </li>
            ))}
          </ul>
          {common.length > 0 && (
            <div className="mt-5">
              <h3 className="font-bold mb-2">{tx(`المشترك بينهما في الجولة ${WEEKS}: ${playersAr(common.length)}`, `In common in gameweek ${WEEKS}: ${common.length}`)}</h3>
              <ul className="flex flex-wrap gap-2">
                {common.map((p) => <li key={p.id} className="rounded-md bg-raise px-2 py-1 text-sm">{p.name}</li>)}
              </ul>
            </div>
          )}
          <button onClick={send} className="btn-lime w-full mt-5">{tx('أرسلها للقروب', 'Send to the group')}</button>
        </section>

        <section className="card">
          <h2 className="title">{tx(`هل ${name(who)} يقلّد؟`, `Is ${name(who)} a copycat?`)}</h2>
          <p className="text-sm text-mute mb-4">
            {mine.source
              ? tx(`${mine.copied} من ${mine.signed} تعاقداً سبقه إليها غيره، وأكثرهم ${name(mine.source.id)}.`, `${mine.copied} of ${mine.signed} signings were made by someone else first, most often ${name(mine.source.id)}.`)
              : tx('لا. كل تعاقداته من رأسه.', 'No. Every signing was an original idea.')}
          </p>
          <ul>
            {recent.slice(0, all ? undefined : 6).map((c) => (
              <li key={`${c.week}-${c.name}`} className="flex items-center gap-3 border-b border-line last:border-0 py-2">
                <PlayerAvatar player={player(c.from)} size="xs" />
                <span className="flex-1 min-w-0">
                  <span className="block font-bold">{c.name}</span>
                  <span className="block text-sm text-mute">{tx(`الجولة ${c.week}، بعد ${name(c.from)} ${byAr(weeksAr(c.after))}`, `Gameweek ${c.week}, ${weeksEn(c.after)} after ${name(c.from)}`)}{c.others.length > 0 && tx(`، وسبقه أيضاً ${c.others.map(name).join(' و')}`, `, and after ${c.others.map(name).join(' & ')} too`)}</span>
                </span>
                <span className="text-end"><span className="num text-2xl">{c.points}</span><span className="block text-xs text-mute">{tx('أول جولة', 'first week')}</span></span>
              </li>
            ))}
          </ul>
          {!all && recent.length > 6 && <button onClick={() => setAll(true)} className="btn-quiet w-full mt-3">{tx('اعرض الكل', 'Show all')}</button>}
        </section>
      </div>

      <section className="card">
        <h2 className="title">{tx('ترتيب المقلّدين', 'The copycat table')}</h2>
        <p className="text-sm text-mute mb-4">
          {copycat.copied > 0 && tx(`${name(copycat.id)} أكثر من يشتري بعد غيره، و${name(idol.id)} أكثر من يتبعه الآخرون.`, `${name(copycat.id)} buys after others most often, and ${name(idol.id)} is followed the most.`)}
        </p>
        <ul className="space-y-3">
          {copyTable.map((c) => (
            <li key={c.id} className="flex items-center gap-3">
              <PlayerAvatar player={player(c.id)} size="sm" />
              <span className="flex-1 min-w-0">
                <span className="block font-bold">{name(c.id)}</span>
                <span className="block text-sm text-mute">
                  {c.source ? tx(`مُلهمه: ${name(c.source.id)}`, `Inspired by ${name(c.source.id)}`) : tx('لا يقلّد أحداً', 'Follows nobody')}
                </span>
              </span>
              <span className="text-center w-16"><span className="num text-2xl">{c.signed ? Math.round((c.copied / c.signed) * 100) : 0}%</span><span className="block text-xs text-mute">{tx('تقليد', 'copied')}</span></span>
              <span className="text-center w-16"><span className="num text-2xl text-lime">{c.followed}</span><span className="block text-xs text-mute">{tx('قلّدوه', 'followed')}</span></span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-mute mt-5">
          {tx(`نحسبها تقليداً إذا تعاقد مع لاعب أول مرة، وكان غيره قد تعاقد معه قبله بـ${COPY_WINDOW} جولات أو أقل. قد تكون صدفة، لكن القروب لن يصدق.`, `A signing counts as copied when it is the first time for that manager and someone else signed the same player up to ${COPY_WINDOW} gameweeks earlier. It may be a coincidence, but the group will not believe it.`)}
        </p>
      </section>
    </div>
  );
}
