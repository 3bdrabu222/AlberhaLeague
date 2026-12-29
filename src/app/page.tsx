'use client';

import { ReactNode } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLive } from '@/contexts/LiveContext';
import LiveBar from '@/components/LiveBar';
import { ChipTag } from '@/components/Bits';
import { PageTitle, Score } from '@/components/Effects';
import PlayerAvatar from '@/components/PlayerAvatar';
import Predict from '@/components/Predict';
import StarBorder from '@/components/reactbits/StarBorder';
import { useTheme } from '@/contexts/ThemeContext';
import RaceTrack from '@/components/RaceTrack';
import Recap from '@/components/Recap';
import {
  CHIP_DEADLINE, Manager, SEASON_WEEKS, WEEKS, chipsLeft, currentHalf, getManager, losersOf, managers, movement,
  odds, pct, pointsAr, pointsEn, weekAvg, weeksAr, weeksEn, winnersOf,
} from '@/utils/league';
import { issue } from '@/utils/paper';

/** The gameweek winner's tile gets a light running around its edge. */
function Tile({ star, children }: { star: boolean; children: ReactNode }) {
  const { theme } = useTheme();
  if (!star) return <div className="card flex items-center gap-4 !p-4">{children}</div>;
  return (
    <StarBorder as="div" data-reveal className="flex items-center gap-4 p-4" color={theme === 'light' ? '#925E04' : '#FFC83D'} duration={6} theme={theme} sparkle backgroundColor="rgb(var(--panel))" textColor="rgb(var(--ink))" borderColor="rgb(var(--line))">
      {children}
    </StarBorder>
  );
}

export default function Home() {
  const { tx, translatePlayerName } = useLanguage();
  const name = (id: number) => translatePlayerName(getManager(id)!.player.name);
  const { open, over, table } = useLive();
  const [first, second] = table ?? managers.map((m) => ({ m, total: m.total }));
  const lead = first.total - second.total;
  const winners = winnersOf(WEEKS);
  const losers = losersOf(WEEKS);
  const climber = [...managers].sort((a, b) => movement(b) - movement(a))[0];
  const byOdds = [...managers].sort((a, b) => odds[b.player.id].title - odds[a.player.id].title);
  /** Chips not played yet, counting the one active in the running gameweek. */
  const inHand = (m: Manager) => chipsLeft(m).filter((c) => c !== table?.find((r) => r.m === m)?.chip);
  const chipWeeksLeft = (currentHalf === 1 ? CHIP_DEADLINE : SEASON_WEEKS) - WEEKS - (open ? 1 : 0);
  const left = SEASON_WEEKS - WEEKS;

  const liveFacts = () => {
    const all = table!.map((r) => r.points);
    const pick = (score: number) => table!.filter((r) => r.points === score).map((r) => r.m.player.id);
    const best = Math.max(...all), worst = Math.min(...all);
    const up = [...table!].sort((a, b) => b.move - a.move)[0];
    return [
      { label: over ? tx('الأعلى في الجولة', 'Best this gameweek') : tx('الأعلى في الجولة حتى الآن', 'Best this gameweek so far'), ids: pick(best), value: best, tone: 'text-lime' },
      { label: over ? tx('الأقل في الجولة', 'Lowest this gameweek') : tx('الأقل في الجولة حتى الآن', 'Lowest this gameweek so far'), ids: pick(worst), value: worst, tone: 'text-down' },
      ...(up.move > 0 ? [{ label: tx('أكبر صعود الآن', 'Biggest climb right now'), ids: [up.m.player.id], value: up.move, plus: true, tone: 'text-up' }] : []),
    ];
  };
  const facts: { label: string; ids: number[]; value: number; plus?: boolean; tone: string }[] = table ? liveFacts() : [
    { label: tx('بطل الجولة', 'Gameweek winner'), ids: winners.map((e) => e.id), value: winners[0].net, tone: 'text-lime' },
    { label: tx('الملعقة الخشبية', 'Wooden spoon'), ids: losers.map((e) => e.id), value: losers[0].net, tone: 'text-down' },
    ...(movement(climber) > 0
      ? [{ label: tx('أكبر صعود', 'Biggest climb'), ids: [climber.player.id], value: movement(climber), plus: true, tone: 'text-up' }]
      : []),
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <PageTitle>
          {lead > 0
            ? tx(`${name(first.m.player.id)} في الصدارة${table ? ' الآن' : ''} بفارق ${pointsAr(lead)}`, `${name(first.m.player.id)} leads by ${pointsEn(lead)}${table ? ' right now' : ''}`)
            : tx('الصدارة بالتساوي!', 'Level at the top!')}
        </PageTitle>
        <p className="text-mute mt-1">
          {left > 0
            ? tx(`انتهت الجولة ${WEEKS}، وباقي ${weeksAr(left)} على خط النهاية`, `Gameweek ${WEEKS} is done, ${weeksEn(left)} to the finish line`)
            : tx('انتهى الموسم', 'The season is over')}
        </p>
      </div>

      <LiveBar />

      {left <= 0 && (
        <Link href="/gala" className="block rounded-xl bg-[#3A0A16] text-[#FFF3E4] p-5 sm:p-8 hover:opacity-90 transition-opacity">
          <span className="block font-display text-3xl sm:text-4xl leading-tight">🎭 {tx('حفل نهاية الموسم جاهز', 'The end of season awards are ready')}</span>
          <span className="block mt-1">{tx('اجمع القروب، وافتح الستار.', 'Gather the group and open the curtain.')}</span>
        </Link>
      )}

      <RaceTrack />

      <section className="grid sm:grid-cols-3 gap-3 sm:gap-4">
        {facts.map((f, i) => (
          <Tile key={f.label} star={i === 0}>
            <PlayerAvatar player={getManager(f.ids[0])!.player} size="md" />
            <div className="flex-1 min-w-0">
              <div className="text-sm text-mute">{f.label}</div>
              <div className="font-bold">{f.ids.map(name).join(tx(' و', ' & '))}</div>
            </div>
            <span className={`num text-5xl ${f.tone}`}><Score value={f.value} plus={f.plus} /></span>
          </Tile>
        ))}
      </section>

      <nav aria-label={tx('صفحات الموسم', 'Season extras')} className="grid sm:grid-cols-2 gap-3 sm:gap-4">
        <Link data-reveal href="/paper" className="rounded-xl bg-[#F8DFD2] text-[#1E1210] p-4 sm:p-6 hover:opacity-90 transition-opacity">
          <span className="block text-sm font-bold text-[#A61E17]">{tx(`جريدة الدوري، العدد ${WEEKS}`, `The League Times, issue ${WEEKS}`)}</span>
          <span className="block font-display text-3xl sm:text-4xl leading-tight">{tx(...issue().lead.headline)}</span>
          <span className="block mt-1 text-sm font-semibold underline underline-offset-4">{tx('اقرأ العدد', 'Read the issue')}</span>
        </Link>
        {left > 0 && (
          <Link data-reveal href="/news" className="rounded-xl bg-[#A61E17] text-white p-4 sm:p-6 hover:opacity-90 transition-opacity">
            <span className="block text-sm font-bold">📢 {tx('أخبار حصرية', 'Exclusive news')}</span>
            <span className="block font-display text-3xl sm:text-4xl leading-tight">{tx(`من سيغيب عن الجولة ${WEEKS + 1}؟`, `Who misses gameweek ${WEEKS + 1}?`)}</span>
            <span className="block mt-1 text-sm font-semibold underline underline-offset-4">{tx('شاهد الأخبار', 'See the news')}</span>
          </Link>
        )}
        {([
          ['/cup', '🏆', tx('كأس الدوري', 'The league cup'), tx('خروج المغلوب بين الأصحاب', 'Knockout among friends')],
          ['/regrets', '🏛️', tx('متحف الندم', 'The regret museum'), tx('أغلى القرارات الخاطئة', 'The costliest mistakes')],
          ['/twins', '🧬', tx('توأمك في الدوري', 'Your league twin'), tx('من يشبهك؟ ومن يقلّدك؟', 'Who is like you, and who copies you?')],
          ['/wrapped', '🎬', tx('شريط الموسم', 'Season wrapped'), tx('قصة كل لاعب في دقيقة', 'Every story in a minute')],
        ] as const).map(([href, icon, title, text]) => (
          <Link key={href} href={href} className="card !p-4 flex items-center gap-4 hover:border-lime transition-colors">
            <span className="text-4xl" aria-hidden>{icon}</span>
            <span><span className="block font-display text-2xl leading-tight">{title}</span><span className="text-sm text-mute">{text}</span></span>
          </Link>
        ))}
        <Link href="/lazy" className="card !p-4 sm:col-span-2 flex items-center gap-4 hover:border-lime transition-colors">
          <span className="text-4xl" aria-hidden>🦥</span>
          <span><span className="block font-display text-2xl leading-tight">{tx('نسختك الكسولة', 'Your lazy twin')}</span><span className="text-sm text-mute">{tx('ماذا لو نمت بعد جولة معينة؟', 'What if you had fallen asleep after a gameweek?')}</span></span>
        </Link>
      </nav>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <section className="card">
          <h2 className="title">{table ? tx(`من يأخذ الدوري؟ (بعد الجولة ${WEEKS})`, `Who wins the league? (after gameweek ${WEEKS})`) : tx('من يأخذ الدوري؟', 'Who wins the league?')}</h2>
          <p className="text-sm text-mute mb-4">
            {tx('لعبنا بقية الموسم 4000 مرة بناءً على أداء كل لاعب حتى الآن. هذه نسبة فوزه باللقب.', 'We played out the rest of the season 4,000 times from each manager’s results so far. This is how often they won.')}
          </p>
          <ul className="space-y-3">
            {byOdds.map((m) => (
              <li key={m.player.id} className="flex items-center gap-3">
                <PlayerAvatar player={m.player} size="xs" />
                <span className="w-24 sm:w-32 text-sm font-semibold">{name(m.player.id)}</span>
                <span className="flex-1 h-3 rounded-full bg-raise overflow-hidden">
                  <span data-bar className="block h-full rounded-full bg-lime" style={{ width: `${odds[m.player.id].title}%` }} />
                </span>
                <span className="num text-xl w-12 text-end">{pct(odds[m.player.id].title)}</span>
              </li>
            ))}
          </ul>
        </section>

        <Recap />
      </div>

      <Predict open={open} />

      {chipWeeksLeft > 0 && (
        <section className="card">
          <h2 className="title">{tx('الخواص المتبقية', 'Chips still in hand')}</h2>
          <p className="text-sm text-mute mb-4">
            {currentHalf === 1
              ? tx(`خواص النصف الأول تنتهي بعد الجولة ${CHIP_DEADLINE}. باقي ${weeksAr(chipWeeksLeft)} لاستخدامها.`, `First-half chips expire after gameweek ${CHIP_DEADLINE}: ${weeksEn(chipWeeksLeft)} left to use them.`)
              : tx(`باقي ${weeksAr(chipWeeksLeft)} على نهاية الموسم.`, `${weeksEn(chipWeeksLeft)} left in the season.`)}
          </p>
          <ul className="grid sm:grid-cols-2 gap-x-8">
            {managers.map((m) => (
              <li key={m.player.id} className="flex items-center gap-3 py-2 border-b border-line">
                <span className="w-24 shrink-0 text-sm font-semibold">{name(m.player.id)}</span>
                <span className="flex flex-wrap gap-1">
                  {inHand(m).length
                    ? inHand(m).map((c) => <ChipTag key={c} chip={c} />)
                    : <span className="text-sm text-mute">{tx('استخدم كل خواصه', 'All used')}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card flex flex-wrap items-center justify-between gap-4">
        <p className="font-semibold">
          {tx(`متوسط الجولة ${WEEKS} كان ${Math.round(weekAvg[WEEKS - 1])} نقطة`, `Gameweek ${WEEKS} averaged ${Math.round(weekAvg[WEEKS - 1])} points`)}
        </p>
        <Link href="/weekly" className="btn-quiet">{tx('كل نتائج الجولات', 'All gameweek results')}</Link>
      </section>
    </div>
  );
}
