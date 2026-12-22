/*
 * Saves every gameweek the Premier League has made final, without anyone's help.
 * GitHub runs it on a schedule (.github/workflows/auto-week.yml); by hand: npm run auto-week
 *
 * It only ever adds the next gameweek. Weeks already saved, and any corrections made
 * in the admin page, are left alone.
 */
const fs = require('fs');
const path = require('path');
const { get, fetchWeek, syncSquads } = require('./syncSquads');

const SEASON_WEEKS = 38;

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
  if (year && year !== official) return { added: [], lineups: false, warnings: [`Site season starts in ${year}, FPL is on ${official}. Nothing to do.`] };

  const added = [];
  for (let week = Object.keys(weeks).length + 1; week <= SEASON_WEEKS; week++) {
    const event = boot.events.find((e) => e.id === week);
    if (!event || !event.finished || !event.data_checked) break;
    const { status, linked, rows } = await fetchWeek(week, root);
    if (status !== 'final') break;
    const manual = players.players.filter((p) => !linked.includes(p.id));
    if (manual.length) {
      warnings.push(`Gameweek ${week} is final, but these managers have no FPL number: ${manual.map((p) => p.name).join(', ')}. Save it in the admin page.`);
      break;
    }
    const entries = rows.flatMap((r) => {
      const p = players.players.find((x) => x.id === r.playerId);
      return p ? [{ playerId: p.id, playerName: p.name, teamName: p.teamName, points: r.points, property: r.property, negatives: r.negatives }] : [];
    });
    if (!entries.length) {
      warnings.push(`FPL returned no teams for gameweek ${week}.`);
      break;
    }
    weeks[`week${week}`] = entries.sort((a, b) => b.points - a.points);
    entries.forEach((e) => (players.players.find((p) => p.id === e.playerId).totalPoints += e.points + e.negatives));
    added.push(week);
  }

  if (added.length) {
    players.players.sort((a, b) => b.totalPoints - a.totalPoints);
    write('weeks', weeks);
    write('players', players);
  }

  // Lineups: for new weeks, and for saved weeks whose points have become final since.
  const squads = read('squads').weeks;
  const lineups = boot.events.some((e) => e.id <= Object.keys(weeks).length && e.finished && e.data_checked && !squads[e.id]?.final);
  if (lineups) await syncSquads(root);
  return { added, lineups, warnings };
}

module.exports = { autoWeek };

if (require.main === module) {
  autoWeek()
    .then(({ added, lineups, warnings }) => {
      warnings.forEach((w) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${w}` : w));
      const message = added.length ? `Gameweek ${added.join(', ')}` : lineups ? 'Final lineups' : '';
      console.log(message || 'Nothing new.');
      if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `message=${message}\n`);
    })
    .catch((error) => {
      console.error(`Automatic update failed: ${error.message}`);
      process.exitCode = 1;
    });
}
