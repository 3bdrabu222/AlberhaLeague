/*
 * Saves every gameweek as soon as its matches are over and the bonus is in, without anyone's help,
 * and puts it right if anything changed by the time the Premier League makes it final.
 * GitHub runs it on a schedule (.github/workflows/auto-week.yml); by hand: npm run auto-week
 *
 * It only ever adds the next gameweek. Final weeks already saved, and any corrections made
 * in the admin page after that, are left alone.
 */
const fs = require('fs');
const path = require('path');
const { get, fetchWeek, syncSquads } = require('./syncSquads');

const SEASON_WEEKS = 38;

const HOUR = 3600 * 1000;

/** Every match over with its bonus in. The official stamp can take many hours more, so it is not waited for. */
const isOver = (fixtures) => fixtures.length > 0 && fixtures.every((f) => {
  const bonus = f.stats.find((s) => s.identifier === 'bonus');
  return (f.finished || f.finished_provisional) && bonus && bonus.h.length + bonus.a.length > 0;
});

/** The last match is near, on, or kicked off less than `hours` ago: worth checking every few minutes. */
const isClose = (fixtures, hours) => {
  const last = Math.max(...fixtures.map((f) => new Date(f.kickoff_time).getTime()));
  return last < Date.now() + 9 * HOUR && last > Date.now() - hours * HOUR;
};

async function autoWeek(root = process.cwd()) {
  const file = (name) => path.join(root, `src/data/${name}.json`);
  const read = (name) => JSON.parse(fs.readFileSync(file(name), 'utf8'));
  const write = (name, value) => fs.writeFileSync(file(name), JSON.stringify(value, null, 2));
  const players = read('players');
  const weeks = read('weeks');
  const warnings = [];

  const boot = await get('bootstrap-static/');
  if (!boot) throw new Error('FPL data is unavailable');
  // Between seasons the site and FPL can be a year apart; never mix the two.
  const year = /\d{4}/.exec(read('league').season)?.[0];
  const official = boot.events[0].deadline_time.slice(0, 4);
  if (year && year !== official) return { added: [], confirmed: [], lineups: false, watch: false, warnings: [`Site season starts in ${year}, FPL is on ${official}. Nothing to do.`] };

  const toEntries = (rows) => rows.flatMap((r) => {
    const p = players.players.find((x) => x.id === r.playerId);
    return p ? [{ playerId: p.id, playerName: p.name, teamName: p.teamName, points: r.points, property: r.property, negatives: r.negatives }] : [];
  }).sort((a, b) => b.points - a.points);
  const addTotals = (entries, sign) => entries.forEach((e) => {
    const p = players.players.find((x) => x.id === e.playerId);
    if (p) p.totalPoints += sign * (e.points + (e.negatives || 0));
  });
  const isFinal = (e) => e.finished && e.data_checked;
  const squads = read('squads').weeks;

  // Weeks saved early: take any correction since, and the final numbers once they are official.
  const confirmed = [];
  const early = [];
  for (const event of boot.events.filter((e) => squads[e.id]?.early && weeks[`week${e.id}`])) {
    const { status, rows } = await fetchWeek(event.id, root, true);
    const key = `week${event.id}`;
    const official = toEntries(rows);
    if (!official.length) continue;
    if (status !== 'final') early.push(event.id);
    const manual = weeks[key].filter((e) => !official.some((o) => o.playerId === e.playerId));
    addTotals(weeks[key], -1);
    weeks[key] = [...official, ...manual].sort((a, b) => b.points - a.points);
    addTotals(weeks[key], 1);
    if (status === 'final') confirmed.push(event.id);
  }

  const added = [];
  let watch = false;
  for (let week = Object.keys(weeks).length + 1; week <= SEASON_WEEKS; week++) {
    const event = boot.events.find((e) => e.id === week);
    if (!event) break;
    if (!isFinal(event)) {
      const fixtures = (event.is_current && (await get(`fixtures/?event=${week}`))) || [];
      if (!isOver(fixtures)) {
        watch = fixtures.length > 0 && isClose(fixtures, 24);
        break;
      }
    }
    const { status, linked, rows } = await fetchWeek(week, root, true);
    const manual = players.players.filter((p) => !linked.includes(p.id));
    if (manual.length) {
      warnings.push(`Gameweek ${week} is over, but these managers have no FPL number: ${manual.map((p) => p.name).join(', ')}. Save it in the admin page.`);
      break;
    }
    const entries = toEntries(rows);
    if (!entries.length) {
      warnings.push(`FPL returned no teams for gameweek ${week}.`);
      break;
    }
    weeks[`week${week}`] = entries;
    addTotals(entries, 1);
    added.push(week);
    if (status !== 'final') early.push(week);
  }

  if (added.length || confirmed.length || early.length) {
    players.players.sort((a, b) => b.totalPoints - a.totalPoints);
    write('weeks', weeks);
    write('players', players);
  }

  // Lineups: for new weeks, and for saved weeks whose points have become final since.
  const lineups = early.length > 0 || boot.events.some((e) => e.id <= Object.keys(weeks).length && isFinal(e) && !squads[e.id]?.final);
  if (lineups) await syncSquads(root, early);
  // Bonus points are often corrected in the first hours, so stay around for them.
  for (const week of early) watch = watch || isClose((await get(`fixtures/?event=${week}`)) || [], 6);
  return { added, confirmed, lineups, watch, warnings };
}

module.exports = { autoWeek };

if (require.main === module) {
  autoWeek()
    .then(({ added, confirmed, lineups, watch, warnings }) => {
      warnings.forEach((w) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${w}` : w));
      const message = added.length ? `Gameweek ${added.join(', ')}` : confirmed.length ? `Gameweek ${confirmed.join(', ')} final` : lineups ? 'Latest corrections' : '';
      console.log(message || 'Nothing new.');
      if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `message=${message}\nwatch=${watch}\n`);
    })
    .catch((error) => {
      console.error(`Automatic update failed: ${error.message}`);
      process.exitCode = 1;
    });
}
