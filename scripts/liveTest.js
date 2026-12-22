/* Rebuilds every finished gameweek as if it were live and compares with the official points. */
const fs = require('fs');
const path = require('path');
const { get } = require('./syncSquads');
const { bonusFromBps, playerStates, scoreTeam } = require('./liveScore');

(async () => {
  const entries = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src/data/fplTeams.json'), 'utf8'));
  const [boot, all] = await Promise.all([get('bootstrap-static/'), get('fixtures/')]);
  const teamOf = Object.fromEntries(boot.elements.map((e) => [e.id, e.team]));
  const pos = Object.fromEntries(boot.elements.map((e) => [e.id, e.element_type]));
  let bonusRight = 0, bonusTotal = 0, right = 0, total = 0, subs = 0;
  const wrong = [];
  for (const event of boot.events.filter((e) => e.finished)) {
    const fixtures = all.filter((f) => f.event === event.id);
    fixtures.forEach((f) => {
      const official = f.stats.find((s) => s.identifier === 'bonus');
      const list = Object.fromEntries([...official.h, ...official.a].map((x) => [x.element, x.value]));
      const mine = bonusFromBps(f);
      bonusTotal++;
      if (JSON.stringify(Object.entries(list).sort()) === JSON.stringify(Object.entries(mine).sort())) bonusRight++;
      else wrong.push(`bonus GW${event.id} ${JSON.stringify(list)} vs ${JSON.stringify(mine)}`);
    });
    const [live, ...teams] = await Promise.all([get(`event/${event.id}/live/`), ...Object.values(entries).map((id) => get(`entry/${id}/event/${event.id}/picks/`))]);
    const state = playerStates({ elements: live.elements, teamOf, fixtures });
    teams.forEach((t, i) => {
      if (!t) return;
      // Undo the official substitutions to get the team as it was at the deadline.
      const picks = t.picks.map((p) => ({ ...p }));
      [...t.automatic_subs].reverse().forEach((s) => {
        const a = picks.find((p) => p.element === s.element_in), b = picks.find((p) => p.element === s.element_out);
        [a.position, b.position] = [b.position, a.position];
      });
      picks.sort((a, b) => a.position - b.position);
      picks.forEach((p) => {
        const plays = p.position <= 11 || t.active_chip === 'bboost';
        p.multiplier = !plays ? 0 : p.is_captain ? (t.active_chip === '3xc' ? 3 : 2) : 1;
      });
      subs += t.automatic_subs.length;
      total++;
      const mine = scoreTeam({ picks, state, pos, chip: t.active_chip, settled: false }).points;
      if (mine === t.entry_history.points) right++;
      else wrong.push(`GW${event.id} manager ${Object.keys(entries)[i]}: ${mine}, official ${t.entry_history.points}, subs ${JSON.stringify(t.automatic_subs.map((s) => [s.element_out, s.element_in]))}`);
    });
  }
  console.log(`Bonus: ${bonusRight}/${bonusTotal} matches. Team points: ${right}/${total} (${subs} automatic substitutions).`);
  wrong.slice(0, 15).forEach((w) => console.log('  ' + w));
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
