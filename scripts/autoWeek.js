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

/** Every match over, bonus confirmed and automatic substitutions made; only the official stamp is missing. */
async function isOver(event, root) {
  if (!event.is_current) return false;
  const [fixtures, days] = await Promise.all([get(`fixtures/?event=${event.id}`), get('event-status/')]);
  const status = (days?.status ?? []).filter((d) => d.event === event.id);
  if (!fixtures?.length || !fixtures.every((f) => f.finished) || !status.length || !status.every((d) => d.bonus_added && d.points === 'r')) return false;

  const live = await get(`event/${event.id}/live/`);
  if (!live) return false;
  const stats = Object.fromEntries(live.elements.map((e) => [e.id, e.stats]));
  const entries = Object.values(JSON.parse(fs.readFileSync(path.join(root, 'src/data/fplTeams.json'), 'utf8')));
  const teams = await Promise.all(entries.map((id) => get(`entry/${id}/event/${event.id}/picks/`)));
  return teams.filter(Boolean).every((t) => {
    const counted = t.picks.filter((p) => p.multiplier > 0);
    const points = counted.reduce((sum, p) => sum + (stats[p.element]?.total_points ?? 0) * p.multiplier, 0);
    // Someone who did not play still counting may mean the substitutions are yet to come.
    return points === t.entry_history.points && counted.every((p) => stats[p.element]?.minutes > 0);
  });
}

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
  if (year && year !== official) return { added: [], confirmed: [], lineups: false, warnings: [`Site season starts in ${year}, FPL is on ${official}. Nothing to do.`] };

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

  // Weeks saved early that are official now: take the final numbers.
  const confirmed = [];
  for (const event of boot.events.filter((e) => isFinal(e) && squads[e.id]?.early && weeks[`week${e.id}`])) {
    const { status, rows } = await fetchWeek(event.id, root);
    const key = `week${event.id}`;
    const official = toEntries(rows);
    if (status !== 'final' || !official.length) continue;
    const manual = weeks[key].filter((e) => !official.some((o) => o.playerId === e.playerId));
    addTotals(weeks[key], -1);
    weeks[key] = [...official, ...manual].sort((a, b) => b.points - a.points);
    addTotals(weeks[key], 1);
    confirmed.push(event.id);
  }

  const added = [];
  const early = [];
  for (let week = Object.keys(weeks).length + 1; week <= SEASON_WEEKS; week++) {
    const event = boot.events.find((e) => e.id === week);
    if (!event) break;
    const over = !isFinal(event) && (await isOver(event, root));
    if (!isFinal(event) && !over) break;
    const { status, linked, rows } = await fetchWeek(week, root);
    if (status !== 'final' && !over) break;
    const manual = players.players.filter((p) => !linked.includes(p.id));
    if (manual.length) {
      warnings.push(`Gameweek ${week} is final, but these managers have no FPL number: ${manual.map((p) => p.name).join(', ')}. Save it in the admin page.`);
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

  if (added.length || confirmed.length) {
    players.players.sort((a, b) => b.totalPoints - a.totalPoints);
    write('weeks', weeks);
    write('players', players);
  }

  // Lineups: for new weeks, and for saved weeks whose points have become final since.
  const lineups = early.length > 0 || boot.events.some((e) => e.id <= Object.keys(weeks).length && isFinal(e) && !squads[e.id]?.final);
  if (lineups) await syncSquads(root);
  if (early.length) {
    const saved = read('squads');
    early.forEach((w) => { if (saved.weeks[w] && !saved.weeks[w].final) saved.weeks[w].early = true; });
    fs.writeFileSync(file('squads'), JSON.stringify(saved));
  }
  return { added, confirmed, lineups, warnings };
}

module.exports = { autoWeek };

if (require.main === module) {
  autoWeek()
    .then(({ added, confirmed, lineups, warnings }) => {
      warnings.forEach((w) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${w}` : w));
      const message = added.length ? `Gameweek ${added.join(', ')}` : confirmed.length ? `Gameweek ${confirmed.join(', ')} final` : lineups ? 'Final lineups' : '';
      console.log(message || 'Nothing new.');
      if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `message=${message}\n`);
    })
    .catch((error) => {
      console.error(`Automatic update failed: ${error.message}`);
      process.exitCode = 1;
    });
}
